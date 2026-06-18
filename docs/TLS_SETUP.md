# TLS/SSL setup for dockworker.ai

> **Revised 2026-06-09.** Two earlier revisions of this doc were wrong: the
> first described Cloud Run (retired ~Feb 2026); the second described AKS
> on `stevedores-aks-hub` (now being decommissioned alongside EKS — see
> [project-gke-fleets-multicloud direction change](https://github.com/stevedores-org/infra-code)).
> The strategic target is **GKE Gateway API**. AKS is, at time of writing,
> the live origin via emergency CF DNS pointing at `20.75.69.187`, but
> that's interim. The migration target is `stevedores-gke-prod` with the
> shared GKE Gateway in `gateway-system`.

## Strategic topology (target — being rolled out)

| Layer                | Target                                                                                                                   | Source-of-truth                                                                                                                          |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend container   | `ghcr.io/stevedores-org/stevedores-org/dockworker-frontend:latest` (or GAR equivalent post-Azure-retirement)                      | this repo                                                                                                                                |
| Cluster              | `stevedores-gke-prod` (GKE Autopilot, us-central1)                                                                            | [`stevedores-org/infra-code`](https://github.com/stevedores-org/infra-code) `crossplane/gcp/hub/control-plane/base/claims/gke-stevedores-prod-claim.yaml` |
| Namespace            | `dockworker`                                                                                                             | `infra-code` `crossplane/gcp/hub/spoke/platform/gateway/httproute-dockworker-ai.yaml` (`ns-dockworker` Object)                           |
| Deployment + Service | `dockworker-ai/dockworker-ai:80` (Service backing the HTTPRoute)                                                         | infra-code (target; not yet deployed to GKE — see "Migration status" below)                                                              |
| Ingress surface      | `gateway.networking.k8s.io/v1 HTTPRoute` attaching to shared Gateway                                                     | `infra-code` `httproute-dockworker-ai.yaml`                                                                                              |
| Shared Gateway       | `shared-tls-gateway` in `gateway-system`, GatewayClass `gke-l7-global-external-managed`, single reserved `GlobalAddress` | `infra-code` `crossplane/gcp/hub/spoke/platform/gateway/{gateway,globaladdress}.yaml`                                                    |
| TLS issuer           | `cert-manager.io/cluster-issuer: letsencrypt-cloudflare` (LE DNS-01 via CF)                                              | `infra-code` `clusterissuer.yaml` + `externalsecret-cloudflare-token.yaml`                                                               |
| Edge proxy           | Cloudflare (orange-cloud, proxied)                                                                                       | `infra-code` `crossplane/cloudflare/hub/infra/base/dns/dockworker.ai/apex-a.yaml`                                                        |

The shared Gateway publishes two TLS listeners per brand
(`https-<brand>-apex` and `https-<brand>-wildcard`), so dockworker.ai
attaches via `https-dockworker-ai-apex` + `https-dockworker-ai-wildcard`.
Per-listener Certificate isolation is automatic via the cert-manager
`gateway-shim` annotation on the Gateway.

## Migration status (2026-06-09)

| Piece                                                              | State                                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GKE Gateway IaC scaffold                                           | ✅ in `infra-code` (originally authored in `dockworker.ai/crossplane/gcp/hub/spoke/platform/gateway/`, migration of that tree into `infra-code` tracked separately)                                                                                                                      |
| `shared-tls-gateway` `Gateway` resource                            | ✅ declared; provisioning state depends on Flux applying against `stevedores-gke-prod`                                                                                                                                                                                                   |
| `GlobalAddress shared-tls-gateway`                                 | ✅ declared in IaC                                                                                                                                                                                                                                                                  |
| Brand HTTPRoute for dockworker.ai                                  | ✅ declared in IaC (HTTP→HTTPS redirect route + main route, both Crossplane-Object-wrapped)                                                                                                                                                                                         |
| Backend `dockworker/dockworker-ai` `Service` + `Deployment` on GKE | ❌ **not yet** — see the inline comment in `httproute-dockworker-ai.yaml`: "backend Service `dockworker-ai` doesn't exist on GKE yet. The HTTPRoute reconciles cleanly but returns 503 NoEndpoints until the dockworker-ai Deployment + Service land in the `dockworker` namespace" |
| CF DNS apex pointed at GKE GlobalAddress                           | ❌ currently pointed at `20.75.69.187` (AKS LB) as the interim live origin                                                                                                                                                                                                          |

So at this exact moment, the GKE Gateway pipe is built and waiting; the
brand workload is still on AKS; the CF DNS is the interim glue. The
remaining work is to (a) deploy `dockworker-frontend` to GKE, (b) verify
through the Gateway, (c) cut the CF DNS over, (d) decommission the AKS
deployment.

## How TLS works end-to-end (target topology)

1. **Client → Cloudflare edge** — TLS terminated by Cloudflare's edge cert
   for `dockworker.ai`. This is CF's own ECC cert, issued by Google Trust
   Services (CF's universal SSL CA since late 2024). Not anything we manage.
2. **Cloudflare → origin** — CF re-encrypts to the shared Gateway's
   `GlobalAddress` IP (`https://<gateway-ip>:443`) in `Full (strict)` mode.
3. **GKE shared Gateway** — Google Cloud HTTPS Load Balancer (GatewayClass
   `gke-l7-global-external-managed`) terminates the inner TLS using the
   per-brand cert from listener `https-dockworker-ai-apex` (LE-issued via
   cert-manager + DNS-01 through CF), then routes to the
   `dockworker-ai` Service in the `dockworker` namespace via HTTPRoute.

## Smoke tests

**Through CF (what users see):**

```bash
curl -sSI https://dockworker.ai/
# Expect: HTTP/2 200, server: cloudflare, cf-ray: <id>
```

**Direct to the GKE Gateway (bypass CF) — post-migration:**

```bash
# Get the Gateway's GlobalAddress IP from infra-code-managed Crossplane
GW_IP=$(kubectl --context=gke_stevedores-org_us-central1_stevedores-gke-prod \
  -n gateway-system get gateway shared-tls-gateway \
  -o jsonpath='{.status.addresses[0].value}')
curl -sSI --resolve "dockworker.ai:443:$GW_IP" https://dockworker.ai/
# Expect: HTTP/2 200; cert issuer = Let's Encrypt (R12 or current)
```

**Direct to current AKS interim origin (until CF DNS cutover):**

```bash
curl -sSI --resolve "dockworker.ai:443:20.75.69.187" -k https://dockworker.ai/
# Expect: HTTP/2 200, content-length ~1215, issuer=Let's Encrypt R12 from AKS cert-manager
```

If through-CF returns 404 with `nginx` in the body, the CF DNS A record
has drifted from a working origin — see [`docs/DNS.md`](DNS.md) for the
IaC location to fix it.

## When the Gateway IP changes (target topology)

`GlobalAddress shared-tls-gateway` is reserved; its IP is stable across
Gateway reconciliations and even cluster rebuilds (provided the address
resource itself isn't deleted from GCP). If it ever does change:

1. Get the current IP from the Crossplane resource (cluster-side):
   ```bash
   kubectl get globaladdress shared-tls-gateway -n crossplane-system \
     -o jsonpath='{.status.atProvider.address}'
   ```
   Or directly from GCP:
   ```bash
   gcloud compute addresses describe shared-tls-gateway --global \
     --format='value(address)'
   ```
2. Open a PR on [`stevedores-org/infra-code`](https://github.com/stevedores-org/infra-code)
   updating `crossplane/cloudflare/hub/infra/base/dns/dockworker.ai/apex-a.yaml`
   `spec.forProvider.value` to the new IP.
3. **Do NOT** edit the Cloudflare dashboard directly. The IaC will fight
   the dashboard and drift will reappear — exactly the failure mode that
   caused the 2026-06-08 outage.

## See also

- [`docs/DNS.md`](DNS.md) — how DNS is managed and where the source of truth lives
- [`docs/MONITORING.md`](MONITORING.md) — alerts for this service
- `stevedores-org/infra-code` `crossplane/cloudflare/README.md` — the full DNS-as-code rationale
- `stevedores-org/infra-code` `crossplane/gcp/hub/spoke/platform/gateway/README.md` — the shared Gateway pattern (under migration from `dockworker.ai`)
