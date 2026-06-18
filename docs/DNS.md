# DNS for dockworker.ai

DNS for the `dockworker.ai` zone is **declared in code** in
[`stevedores-org/infra-code`](https://github.com/stevedores-org/infra-code), applied
to the cluster by Flux, and reconciled to Cloudflare by the
crossplane-contrib `provider-cloudflare`.

|                 |                                                                                                                                                                                                  |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Source of truth | [`crossplane/cloudflare/hub/infra/base/dns/dockworker.ai/`](https://github.com/stevedores-org/infra-code/tree/develop/crossplane/cloudflare/hub/infra/base/dns/dockworker.ai) in `stevedores-org/infra-code` |
| Provider        | `xpkg.upbound.io/crossplane-contrib/provider-cloudflare:v0.5.0`                                                                                                                                  |
| Zone ID         | `b6313b7d5345fdcaf630d1d28147deb9` (account `f1be33af27cf878e2e81cb29a0d886f7`)                                                                                                                  |
| Drift detector  | weekly cf-audit AgentRun in [`stevedores-org/stevedores-org-cloudflare-progress`](https://github.com/stevedores-org/stevedores-org-cloudflare-progress)                                                                  |

## Current records

| Name                   | Type | Value          | Proxied | Why                                     | Status                               |
| ---------------------- | ---- | -------------- | ------- | --------------------------------------- | ------------------------------------ |
| `dockworker.ai` (apex) | A    | `20.75.69.187` | yes     | AKS ingress-nginx LB on `stevedores-aks-hub` | **interim — pending cutover to GKE** |

> **Interim state**: `20.75.69.187` is the AKS LB IP from the
> being-decommissioned `stevedores-aks-hub` cluster. It's the live origin
> right now because that's where the dockworker.ai workload still runs.
> Per the [GKE Gateway direction](TLS_SETUP.md#strategic-topology-target--being-rolled-out)
> this value flips to the `shared-tls-gateway` `GlobalAddress` IP on
> `stevedores-gke-prod` as soon as the dockworker-frontend Deployment + Service
> are stood up on GKE. Don't be surprised when this record changes.

Subdomains (e.g. `staging.dockworker.ai`, `api.dockworker.ai`) belong in
the same directory as their own `<subdomain>-<type>.yaml` files; see the
kustomization pattern in infra-code.

## Editing — DO

1. Open a PR on `stevedores-org/infra-code` modifying the relevant `*.yaml`
   under `crossplane/cloudflare/hub/infra/base/dns/dockworker.ai/`.
2. Wait for review + merge to `develop`.
3. Flux applies the change. The Crossplane provider reconciles to
   Cloudflare. `dig` shows the new value within a minute or so for
   proxied records (CF anycast is fast).

## Editing — DO NOT

**Do not edit the Cloudflare dashboard for this zone directly.** The IaC
becomes the source of truth on apply; dashboard edits will be
overwritten on the next reconcile loop, OR (worse) Crossplane will skip
the apply because the live state matches and the dashboard drift will
persist until the next IaC change forces a touch.

Dashboard drift is exactly what caused the
[2026-06-08 production 404 outage](https://github.com/stevedores-org/dockworker.ai/issues/10)
on this brand. Don't repeat it. See [`docs/OUTAGE_RUNBOOK.md`](OUTAGE_RUNBOOK.md).

## Emergency override

If `infra-code` Flux is broken or the provider is unhealthy and you need
to update DNS right now:

1. Edit the CF dashboard. Note the change in this doc with date + reason.
2. **Same day**: open the matching `infra-code` PR. Until the IaC catches
   up, the dashboard is the source of truth and operators need to know.
3. **Within the week**: get the Flux/provider issue resolved so this
   doesn't become a habit. The weekly cf-audit will flag any divergence
   that persists.

## Smoke test

```bash
# Through CF (what users see)
curl -sSI https://dockworker.ai/

# Direct to current AKS interim origin (bypass CF)
curl -sSI --resolve "dockworker.ai:443:20.75.69.187" -k https://dockworker.ai/

# Direct to GKE Gateway (post-migration)
GW_IP=$(kubectl --context=gke_stevedores-org_us-central1_stevedores-gke-prod \
  -n gateway-system get gateway shared-tls-gateway \
  -o jsonpath='{.status.addresses[0].value}')
curl -sSI --resolve "dockworker.ai:443:$GW_IP" -k https://dockworker.ai/

# What CF DNS resolves to (CF anycast — should be 104.x / 172.x ranges)
dig +short dockworker.ai @1.1.1.1
```
