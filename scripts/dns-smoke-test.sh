#!/usr/bin/env bash
# Smoke-test dockworker.ai DNS and origin health.
# Usage: ./scripts/dns-smoke-test.sh
# See docs/OUTAGE_RUNBOOK.md and docs/DNS.md.

set -euo pipefail

BRAND="${BRAND:-dockworker.ai}"
AKS_INTERIM_IP="${AKS_INTERIM_IP:-20.75.69.187}"
GKE_CONTEXT="${GKE_CONTEXT:-gke_stevedores-org_us-central1_stevedores-gke-prod}"
GATEWAY_NS="${GATEWAY_NS:-gateway-system}"
GATEWAY_NAME="${GATEWAY_NAME:-shared-tls-gateway}"

pass=0
fail=0

check() {
  local label="$1"
  shift
  echo ""
  echo "== $label =="
  if "$@"; then
    echo "PASS: $label"
    pass=$((pass + 1))
  else
    echo "FAIL: $label"
    fail=$((fail + 1))
  fi
}

curl_head() {
  curl -sSI --max-time 15 "$@" 2>&1 | head -20
}

# Through Cloudflare (user path)
check "Through Cloudflare" bash -c \
  "curl_head https://${BRAND}/ | grep -qE 'HTTP/[0-9.]+ 200'"

# Direct to interim AKS origin (bypass CF)
check "Direct AKS interim origin (${AKS_INTERIM_IP})" bash -c \
  "curl_head --resolve ${BRAND}:443:${AKS_INTERIM_IP} -k https://${BRAND}/ | grep -qE 'HTTP/[0-9.]+ 200'"

# GKE Gateway (post-migration) — skip gracefully if kubectl/Gateway unavailable
if command -v kubectl >/dev/null 2>&1; then
  GW_IP="$(kubectl --context="${GKE_CONTEXT}" -n "${GATEWAY_NS}" get gateway "${GATEWAY_NAME}" \
    -o jsonpath='{.status.addresses[0].value}' 2>/dev/null || true)"
  if [[ -n "${GW_IP}" ]]; then
    check "Direct GKE Gateway (${GW_IP})" bash -c \
      "curl_head --resolve ${BRAND}:443:${GW_IP} -k https://${BRAND}/ | grep -qE 'HTTP/[0-9.]+ 200'"
  else
    echo ""
    echo "== Direct GKE Gateway =="
    echo "SKIP: Gateway ${GATEWAY_NAME} has no address (not provisioned or no kubectl access)"
  fi
else
  echo ""
  echo "== Direct GKE Gateway =="
  echo "SKIP: kubectl not installed"
fi

# CF DNS resolution (anycast ranges)
echo ""
echo "== Cloudflare DNS (dig) =="
dig +short "${BRAND}" @1.1.1.1 || true

echo ""
echo "Summary: ${pass} passed, ${fail} failed"
if [[ "${fail}" -gt 0 ]]; then
  echo "See docs/OUTAGE_RUNBOOK.md for 404 (DNS drift) vs 503 (no backends)."
  exit 1
fi
