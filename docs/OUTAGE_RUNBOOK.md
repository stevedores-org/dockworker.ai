# Outage runbook — dockworker.ai

Operational playbook for production incidents on `dockworker.ai`. Born from
[Issue #10](https://github.com/stevedores-org/dockworker.ai/issues/10) (2026-06-08
CF DNS drift → 404).

## Quick diagnosis

```bash
./scripts/dns-smoke-test.sh
```

| Check              | Command                                                                        | Healthy                          |
| ------------------ | ------------------------------------------------------------------------------ | -------------------------------- |
| Through CF         | `curl -sSI https://dockworker.ai/`                                             | HTTP/2 **200**                   |
| Direct AKS interim | `curl -sSI --resolve dockworker.ai:443:20.75.69.187 -k https://dockworker.ai/` | HTTP/2 **200**, ~1215 bytes HTML |
| CF DNS             | `dig +short dockworker.ai @1.1.1.1`                                            | CF anycast (104.x / 172.x)       |

## 404 + nginx body (CF DNS drift)

**Symptom:** `curl https://dockworker.ai/` returns HTTP 404 with an `nginx`
body. `server: cloudflare`. Direct curl to the known-good AKS LB IP returns 200.

**Root cause:** Cloudflare apex A record points at a **stale GCP origin**
(retired Cloud Run mapping). TLS handshake to the wrong origin shows a
**Google Trust Services** cert instead of **Let's Encrypt R12** from AKS
cert-manager.

### Remediation

1. Confirm AKS origin is healthy:
   ```bash
   curl -sSI --resolve "dockworker.ai:443:20.75.69.187" -k https://dockworker.ai/
   ```
2. Fix DNS via IaC (preferred):
   - Open PR on `stevedores-org/infra-code` updating
     `crossplane/cloudflare/hub/infra/base/dns/dockworker.ai/apex-a.yaml`
     `spec.forProvider.value` → `20.75.69.187` (interim) or the GKE Gateway
     `GlobalAddress` IP (post-migration).
   - Wait for Flux + Crossplane reconcile.
3. Emergency only: edit CF dashboard, then **same day** open matching
   `infra-code` PR. See [`docs/DNS.md`](./DNS.md#emergency-override).

### Prevention

- Never retire an origin without updating CF DNS **in the same change window**
- Keep [`docs/TLS_SETUP.md`](./TLS_SETUP.md) and [`docs/DNS.md`](./DNS.md)
  current — stale docs sent operators to Cloud Run for 121 days
- Wire cf-audit drift detector against `infra-code` (tracked in
  `stevedores-org-cloudflare-progress`)

## 503 (no healthy backends)

**Symptom:** HTTP 503 through CF **and** direct to the known origin IP.

**Root cause:** Ingress/Gateway is reachable but the backend Service has no
ready Endpoints (pods down, `Pending`, or not deployed).

### Remediation

1. Check endpoints:
   ```bash
   kubectl --context=stevedores-aks-hub -n dockworker-ai get po,svc,endpoints dockworker-frontend
   ```
2. Common fixes:
   - Scale down to 1 replica if second pod is `Pending` (resource quota)
   - Restart rollout: `kubectl rollout restart deploy/dockworker-frontend -n dockworker-ai`
   - Verify image pull from ACR/GAR
3. Post-migration: ensure `dockworker-frontend` Deployment + Service exist on
   GKE in the `dockworker` namespace before cutting CF DNS to the Gateway IP.

Track recurring `Pending` pods in a dedicated issue — see
[#32](https://github.com/stevedores-org/dockworker.ai/issues/32).

## Post-incident

1. Update this runbook if a new failure mode was discovered
2. File `infra-code` PR if DNS changed under emergency override
3. Comment on [Issue #10](https://github.com/stevedores-org/dockworker.ai/issues/10)
   with timeline + root cause confirmation
4. Verify Better Stack monitor auto-resolved

## See also

- [DNS.md](./DNS.md)
- [TLS_SETUP.md](./TLS_SETUP.md)
- [MONITORING.md](./MONITORING.md)
