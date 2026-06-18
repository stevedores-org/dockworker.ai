# Architecture Documentation

| Document                                                                   | Description                                                                                        |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| [ARCHITECTURE_HYBRID_APKO_NIX.md](./ARCHITECTURE_HYBRID_APKO_NIX.md)       | **v2 architecture** — hybrid APKO + Nix engines for K8s OCI packaging                              |
| [adr/001-hybrid-apko-nix-engines.md](./adr/001-hybrid-apko-nix-engines.md) | ADR: decision record for three-engine model                                                        |
| [DNS.md](./DNS.md)                                                         | DNS source of truth for dockworker.ai                                                              |
| [TLS_SETUP.md](./TLS_SETUP.md)                                             | TLS / Gateway configuration                                                                        |
| [MONITORING.md](./MONITORING.md)                                           | Observability (Better Stack, K8s probes)                                                           |
| [OUTAGE_RUNBOOK.md](./OUTAGE_RUNBOOK.md)                                   | 404 DNS drift / 503 backend diagnosis ([#10](https://github.com/stevedores-org/dockworker.ai/issues/10)) |

## Build engines (summary)

```
engine = nix     → flake.nix compiles and produces OCI (current default)
engine = apko    → APKO assembles OCI from staged artifacts
engine = hybrid  → Nix compile → APKO pack (recommended for new K8s Rust services)
engine = auto    → dockworker router selects per target
```

See the [full architecture doc](./ARCHITECTURE_HYBRID_APKO_NIX.md) for schema,
CI integration, and migration phases.
