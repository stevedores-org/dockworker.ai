# ADR 001: Hybrid APKO + Nix Build Engines for K8s OCI Packaging

**Status:** Proposed  
**Date:** 2026-06-13  
**Deciders:** Platform / dockworker.ai maintainers  
**Related:** [Architecture doc](../ARCHITECTURE_HYBRID_APKO_NIX.md)

## Context

dockworker.ai today builds OCI images exclusively via **Nix** (`flake.nix` →
`dockerTools.streamLayeredImage` / `nix2container`) driven by `dockworker.toml`
with `builder = "nix"`. This works well for hermetic Rust/Bun builds but is not
optimized for:

- Fast multi-arch K8s image assembly
- Native SPDX SBOM generation at pack time (APKO strength)
- Wolfi/Chainguard base-image workflows already referenced in fleet configs
  (`cgr.dev/chainguard/static`, etc.)

The org policy **forbids Dockerfiles** but does not forbid APKO — APKO is an
OCI assembly tool, not a Dockerfile replacement in the banned sense.

Fleet repos (`dockworker.ai`, `mom`, `ciso-agent`, `bullpen`) need a single
dockworker contract that supports:

1. **Nix-only** — retain current behavior for complex closures
2. **APKO-only** — static assets / simple artifact packaging
3. **Hybrid** — Nix compiles artifacts; APKO assembles the K8s-ready image

## Decision

Introduce a **three-engine model** in dockworker.ai:

| Engine   | Compile                     | OCI assembly                          | Default for                  |
| -------- | --------------------------- | ------------------------------------- | ---------------------------- |
| `nix`    | Nix flake                   | Nix (`dockerTools` / `nix2container`) | Legacy / complex closures    |
| `apko`   | External or `[build]` steps | APKO (`apko build`)                   | Bun dist, pre-built binaries |
| `hybrid` | Nix flake (`[targets.nix]`) | APKO (`[targets.apko]`)               | **New Rust K8s services**    |

**Org default for K8s-bound services:** `engine = "hybrid"`.

**Single manifest:** `dockworker.toml` remains the source of truth. `apko.yaml`
may be hand-authored or **generated** from TOML; generated files live under
`.dockworker/generated/`.

**Image metadata ownership:** For `apko` and `hybrid`, runtime config
(entrypoint, user, ports, labels) is declared in `dockworker.toml` / generated
`apko.yaml` — **not** duplicated in `flake.nix` `config` blocks.

## Consequences

### Positive

- Keeps Nix reproducibility for compilation
- APKO-native SBOM + multi-arch for K8s spokes
- Aligns with Chainguard/Wolfi bases already in OCI migration docs
- No Dockerfile reintroduction

### Negative

- Additional staging step in hybrid pipeline
- Two config surfaces unless generation is enforced
- CI must install both Nix and APKO on hybrid runners

### Neutral

- Existing `engine = "nix"` targets unchanged until explicitly migrated
- GPU images (`[oci.gpu]`) remain on CUDA base images; APKO path deferred

## Alternatives considered

1. **Nix-only forever** — rejected; misses APKO K8s packaging ergonomics
2. **APKO-only, drop Nix compile** — rejected; loses hermetic Rust/Bun builds
3. **Dockerfile / buildx** — rejected by org policy
4. **Melange + APKO custom bases** — deferred to Phase 4 (optional)

## Implementation tracking

See GitHub issues labeled `architecture` and milestone `apko-hybrid-v1`.
