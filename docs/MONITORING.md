# Monitoring & Observability

dockworker.ai runs on Kubernetes (interim: AKS `stevedores-aks-hub`; target: GKE
`stevedores-gke-prod` via shared Gateway). Cloud Run was retired ~Feb 2026 — do not
use Cloud Run metrics or deploy paths when investigating this brand.

## Overview

| Layer   | Tool                                                                         | Purpose                              |
| ------- | ---------------------------------------------------------------------------- | ------------------------------------ |
| Edge    | [Better Stack](https://uptime.betterstack.com/team/t483057/monitors/3904912) | External uptime + incident webhooks  |
| DNS     | `infra-code` Crossplane + weekly cf-audit                                    | IaC source of truth; drift detection |
| Cluster | Kubernetes probes + pod logs                                                 | Liveness/readiness, rollout health   |
| Gateway | GKE `shared-tls-gateway` HTTPRoute status                                    | Post-migration origin health         |

## Better Stack Uptime Monitoring

- **Monitor ID**: 3904912
- **Team ID**: t483057
- **Dashboard**: https://uptime.betterstack.com/team/t483057/monitors/3904912

Tracks availability, latency, uptime %, and opens incidents automatically.
Configure alert channels (email, Slack, PagerDuty, webhook) in the Better Stack
dashboard.

## Health check endpoints

The frontend nginx container serves static assets on port `8080`.

| Probe     | Path    | Expected |
| --------- | ------- | -------- |
| Liveness  | `GET /` | HTTP 200 |
| Readiness | `GET /` | HTTP 200 |

```bash
# Through Cloudflare (user path)
curl -sSI https://dockworker.ai/

# Direct to interim AKS origin (bypass CF)
curl -sSI --resolve "dockworker.ai:443:20.75.69.187" -k https://dockworker.ai/
```

See [`scripts/dns-smoke-test.sh`](../scripts/dns-smoke-test.sh) for the full
smoke-test matrix (CF, AKS interim, GKE Gateway).

## Kubernetes monitoring

### Check deployment health

```bash
# Interim AKS cluster
kubectl --context=stevedores-aks-hub -n dockworker-ai get deploy,po,svc,endpoints dockworker-frontend
kubectl --context=stevedores-aks-hub -n dockworker-ai logs deploy/dockworker-frontend --tail=50
```

Look for:

- `READY` replicas < desired (e.g. `1/2` with a `Pending` pod — see [#32](https://github.com/stevedores-org/dockworker.ai/issues/32))
- `NoEndpoints` on the Service (origin returns 503)
- Image pull failures or resource quota blocks on `Pending` pods

### Post-migration (GKE target)

```bash
kubectl --context=gke_stevedores-org_us-central1_stevedores-gke-prod -n dockworker get deploy,svc,endpoints
kubectl --context=gke_stevedores-org_us-central1_stevedores-gke-prod \
  -n gateway-system get gateway shared-tls-gateway
```

## Symptom → likely cause

| User sees                           | Origin direct | Likely cause                                | Runbook                                                              |
| ----------------------------------- | ------------- | ------------------------------------------- | -------------------------------------------------------------------- |
| HTTP 404 + `nginx` body via CF      | 200 OK        | CF DNS points at stale GCP origin           | [OUTAGE_RUNBOOK.md](./OUTAGE_RUNBOOK.md#404-nginx-body-cf-dns-drift) |
| HTTP 503 via CF                     | 503           | No healthy endpoints behind ingress/Gateway | [OUTAGE_RUNBOOK.md](./OUTAGE_RUNBOOK.md#503-no-healthy-backends)     |
| HTTP 200 direct, 404 via CF         | —             | CF DNS drift (wrong origin IP)              | [`docs/DNS.md`](./DNS.md)                                            |
| TLS issuer mismatch (GTS vs LE R12) | —             | CF talking to wrong origin                  | [`docs/TLS_SETUP.md`](./TLS_SETUP.md)                                |

## DNS drift detection

Live DNS is declared in
[`stevedores-org/infra-code`](https://github.com/stevedores-org/infra-code)
(`crossplane/cloudflare/hub/infra/base/dns/dockworker.ai/`). The weekly
cf-audit AgentRun in `stevedores-org-cloudflare-progress` compares live Cloudflare
state against IaC.

**Do not edit the Cloudflare dashboard** for routine changes — open an
`infra-code` PR instead. Dashboard drift caused the
[2026-06-08 production 404](https://github.com/stevedores-org/dockworker.ai/issues/10).

## Logging

### AKS (interim)

```bash
kubectl --context=stevedores-aks-hub -n dockworker-ai logs -l app=dockworker-frontend -f
```

### GKE (target)

```bash
kubectl --context=gke_stevedores-org_us-central1_stevedores-gke-prod -n dockworker \
  logs -l app=dockworker-frontend -f
```

## Alerting checklist

1. Better Stack monitor `3904912` — downtime > 1 min → page on-call
2. Confirm whether symptom is DNS drift (404 nginx) vs backend down (503)
3. Run `./scripts/dns-smoke-test.sh` before changing DNS
4. Fix DNS via `infra-code` PR, not dashboard (except emergency override in
   [`docs/DNS.md`](./DNS.md#emergency-override))

## References

- [DNS.md](./DNS.md) — DNS source of truth
- [TLS_SETUP.md](./TLS_SETUP.md) — Gateway / TLS topology
- [OUTAGE_RUNBOOK.md](./OUTAGE_RUNBOOK.md) — 404/503 diagnosis steps
- [Issue #10](https://github.com/stevedores-org/dockworker.ai/issues/10) — 2026-06-08 outage post-mortem
- [Better Stack docs](https://betterstack.com/docs)

**Last updated:** 2026-06-14
