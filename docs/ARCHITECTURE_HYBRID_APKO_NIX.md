# dockworker.ai Architecture: Hybrid APKO + Nix for K8s OCI Packaging

**Status:** Proposed (v2)  
**Last updated:** 2026-06-14  
**ADR:** [001-hybrid-apko-nix-engines.md](./adr/001-hybrid-apko-nix-engines.md)

This document defines the revised dockworker.ai architecture: **APKO as a
first-class K8s packaging engine**, with **Nix flakes retained** for hermetic
compilation. Dockerfiles remain forbidden.

---

## Executive summary

| Today                             | Proposed v2                                  |
| --------------------------------- | -------------------------------------------- |
| `builder = "nix"` only            | `engine = nix \| apko \| hybrid \| auto`     |
| `flake.nix` → OCI tarball         | Nix compile **or** APKO assemble **or** both |
| Chainguard bases in TOML metadata | Wolfi packages via APKO `contents.packages`  |
| `build-oci-image.yml` (Nix)       | Engine-aware CI matrix                       |

**Default for new K8s services:** `engine = "hybrid"` (Nix compile → APKO pack).

---

## Design goals

1. **Keep Nix flakes** for reproducible Rust/Bun/Python compilation.
2. **Add APKO** as the preferred **K8s OCI assembly** path.
3. **Single manifest** — `dockworker.toml` drives all engines.
4. **Preserve sovereign guarantees** — SLSA, SPDX SBOM, warden scan, sigstore,
   hub-and-spoke registry mirroring.
5. **Incremental migration** — existing Nix-only targets keep working.

---

## System context

```mermaid
flowchart TB
  subgraph repos["Fleet repos (dockworker.ai, mom, bullpen, …)"]
    DT["dockworker.toml"]
    FN["flake.nix"]
  end

  subgraph dw["dockworker.ai"]
    CLI["dockworker CLI<br/>rust-backend/crates/dockworker-cli"]
    CORE["dockworker-core<br/>config + engine router"]
    API["dockworker-api<br/>packaging routes"]
    UI["Frontend<br/>PackagingWizard / FleetManagement"]
  end

  subgraph engines["Build engines"]
    NIX["Nix engine"]
    APKO["APKO engine"]
    HYB["Hybrid engine"]
  end

  subgraph delivery["K8s delivery"]
    REG["GAR / GHCR / ACR"]
    K8S["GKE / EKS / AKS spokes"]
    GIT["Flux / Kustomize GitOps"]
  end

  DT --> CLI & API
  FN --> engines
  CLI --> CORE --> engines
  API --> CORE
  UI --> API
  NIX & APKO & HYB --> REG
  REG --> GIT --> K8S
```

---

## Build engine model

### Engine selection

```mermaid
flowchart TD
  START["Service needs OCI image"] --> Q1{"Full Nix closure<br/>required in image?"}
  Q1 -->|Yes| NIX["engine = nix"]
  Q1 -->|No| Q2{"Compile with Nix flake?"}
  Q2 -->|Yes| HYB["engine = hybrid"]
  Q2 -->|No| APKO["engine = apko"]
```

| Engine       | Nix role               | APKO role         | When to use                                    |
| ------------ | ---------------------- | ----------------- | ---------------------------------------------- |
| **`nix`**    | Compile + OCI          | —                 | Complex store paths, existing migrated images  |
| **`apko`**   | Optional dev shell     | Full OCI assembly | Bun `dist/`, static sites, pre-built artifacts |
| **`hybrid`** | Compile artifacts only | K8s OCI assembly  | **Default** for Rust agents on K8s             |
| **`auto`**   | Router decides         | Router decides    | CI default; resolves per `[targets]`           |

### Resolution order

1. `[[targets]].engine` override
2. Root `engine = "…"` in `dockworker.toml`
3. Fleet policy file (future: `dockworker.ai` org config)
4. Fallback: `nix` (backward compatible)

---

## Build pipelines

### Pipeline A — Nix engine (unchanged)

Used by this repo's frontend today (`flake.nix` + `build-oci-image.yml`).

```
dockworker.toml → nix build .#image → OCI tarball → warden → skopeo push → K8s
```

### Pipeline B — APKO engine

```
[build] steps (optional) → stage artifacts → apko build → warden → push → K8s
```

Example generated `apko.yaml` (from TOML):

```yaml
contents:
  repositories:
    - https://packages.wolfi.dev/os
  packages:
    - ca-certificates-bundle
  files:
    - source: .dockworker/staging/dockworker-api
      destination: /usr/bin/dockworker-api
      mode: 0755
      uid: 65532
      gid: 65532
entrypoint:
  command: /usr/bin/dockworker-api
accounts:
  run-as: nonroot
archs:
  - amd64
  - arm64
```

### Pipeline C — Hybrid engine (recommended default)

```
nix build .#<output>  →  dockworker stage  →  apko build  →  attest  →  push  →  K8s
```

```mermaid
sequenceDiagram
  participant CI as GitHub Actions
  participant DW as dockworker CLI
  participant NX as Nix
  participant AK as APKO
  participant REG as Artifact Registry
  participant K8S as Kubernetes

  CI->>DW: dockworker build --target dockworker-api
  DW->>NX: nix build .#dockworker-api
  NX-->>DW: /nix/store/.../bin/dockworker-api
  DW->>DW: stage → .dockworker/staging/
  DW->>AK: apko build apko.yaml tag oci.tar
  AK-->>DW: OCI + SPDX SBOM
  DW->>DW: warden scan + cosign sign
  DW->>REG: skopeo copy (digest pin)
  K8S->>REG: pull by digest (GitOps)
```

**Staging directory contract:**

```
.dockworker/
├── nix/           # nix build out-link (gitignored)
├── staging/       # flattened artifacts for APKO
├── generated/     # apko.yaml (from TOML if not overridden)
└── oci.tar        # final tarball before push
```

---

## `dockworker.toml` v2 schema

Unifies the dialect used across fleet repos. Root-level fields extend the
existing `[package]` / `[oci]` format in this repository.

**APKO note:** APKO assembles images from package repositories (e.g. Wolfi) and
staged files — it does **not** accept OCI base images (`FROM`-style refs). The
`[targets.apko]` section specifies `repositories` + `packages` (mapped to
`contents` in generated `apko.yaml`). Nix artifacts must declare both `source`
(store-relative path) and `destination` (in-image path) so `apko_gen` can emit
deterministic `contents.files` entries.

### Root manifest

```toml
id = "dockworker-api"
engine = "hybrid"   # nix | apko | hybrid | auto

[defaults]
registry = "us-central1-docker.pkg.dev/${GCP_PROJECT_ID}/stevedores-org"

[provenance]
slsa = true
sbom = true

[warden]
scan = true
fail_on = "high"

[[targets]]
name = "dockworker-api"
context = "rust-backend"
image = "dockworker-api"
runtime = "rust"
engine = "hybrid"

  [targets.nix]
  flake = "rust-backend/flake.nix"
  output = "dockworker-api"      # packages.${system}.dockworker-api
  artifacts = [
    { source = "bin/dockworker-api", destination = "/usr/bin/dockworker-api" },
  ]

  [targets.apko]
  # config = "apko.yaml"       # optional override; else generated
  repositories = ["https://packages.wolfi.dev/os"]
  packages = ["ca-certificates-bundle"]
  archs = ["amd64", "arm64"]

  [targets.oci]
  entrypoint = ["/usr/bin/dockworker-api"]
  user = "nonroot:nonroot"
  expose = ["8080/tcp"]

  [targets.deploy]
  targets = ["kubernetes"]
  namespace = "dockworker"
```

### Backward compatibility

Existing configs using `[oci] builder = "nix"` map to `engine = "nix"`:

```toml
[oci]
builder = "nix"   # equivalent to engine = "nix"
```

The Rust parser in `dockworker-core` should accept both during migration.

### Pure Nix target (no change)

```toml
[[targets]]
name = "dockworker-frontend"
engine = "nix"
nix_output = "image"
```

### Pure APKO target (Bun frontend)

```toml
[[targets]]
name = "dockworker-frontend"
engine = "apko"
runtime = "bun"

  [targets.build]
  install = "bun install --frozen-lockfile"
  build = "bun run build"

  [targets.apko]
  repositories = ["https://packages.wolfi.dev/os"]
  packages = ["ca-certificates-bundle", "nginx"]
  artifacts = [
    { source = "dist/**", destination = "/usr/share/nginx/html/" },
    { source = "nginx.conf", destination = "/etc/nginx/nginx.conf" },
  ]
```

---

## dockworker.ai component changes

### `dockworker-core` (`rust-backend/crates/dockworker-core`)

| Module             | Responsibility                                                      |
| ------------------ | ------------------------------------------------------------------- |
| `config.rs`        | Parse v2 schema; map `builder` → `engine`                           |
| `engine/mod.rs`    | Engine trait + router                                               |
| `engine/nix.rs`    | `nix build` + load tarball                                          |
| `engine/apko.rs`   | Generate/run APKO                                                   |
| `engine/hybrid.rs` | Nix → stage → APKO                                                  |
| `stage.rs`         | Copy nix store paths → staging dir                                  |
| `apko_gen.rs`      | TOML → `apko.yaml` (artifact source/destination → `contents.files`) |

### `dockworker-cli`

New / extended commands:

```bash
dockworker plan [--target NAME]     # dry-run: engine, layers, tag
dockworker build [--engine auto]    # route to engine
dockworker stage                    # hybrid: nix output → staging (planned)
dockworker validate                 # schema + engine prereqs
```

`dockworker plan` is implemented (#15); **`dockworker build --engine apko`** runs staging + generated `apko.yaml` + `apko build` (#16). Hybrid execution lands in #17.

### `dockworker-api`

Extend `routes/packaging.rs` to accept `engine` in package requests and return
engine-specific build plans for the Packaging Wizard UI. **Implemented in #20:**
`POST /package/plan` (dry-run) and `POST /package` (compliance preview).

### Frontend (`components/PackagingWizard.tsx`) — ✅ #20

- Engine selector: Nix / APKO / Hybrid / Auto
- `POST /package/plan` — shows `dockworker plan` summary lines + layers
- Generated `apko.yaml` preview (APKO/Hybrid engines)
- Warden scan + SBOM status post-build (`POST /package`)
- Fleet modal: `components/fleet/PackageModal.tsx` (same API)

---

## K8s packaging path (unchanged contract)

Images produced by any engine follow the same delivery path:

1. **Build** on Linux CI (amd64 + arm64 matrix)
2. **Scan** via warden (`fail_on = "high"`)
3. **Sign** with sigstore keyless OIDC
4. **Push** primary registry + best-effort mirrors (`[[registry.mirrors]]`)
5. **Deploy** via GitOps — digest-pinned in prod overlays

This repo's K8s manifests live under `k8s/`:

```
k8s/base/deployment.yaml
k8s/overlays/saas-production/
k8s/overlays/gpu/
```

New OCI label on all v2 builds:

```
org.opencontainers.image.builder = "dockworker/apko-hybrid"
ai.stevedores.engine = "hybrid"   # or nix | apko
```

---

## CI integration

### Current

- `.github/workflows/build-oci-image.yml` — Nix frontend build
- `.github/workflows/build-gpu-oci.yml` — GPU variants
- `.github/workflows/deploy-rust-backend.yaml` — Rust backend

### Proposed

Replace / extend with engine-aware workflow:

```yaml
strategy:
  matrix:
    target: [dockworker-frontend, dockworker-api]
    include:
      - target: dockworker-frontend
        engine: apko
      - target: dockworker-api
        engine: hybrid

steps:
  - uses: DeterminateSystems/nix-installer-action
  - uses: chainguard-dev/setup-apko@v1
  - run: dockworker build --target ${{ matrix.target }} --engine ${{ matrix.engine }}
  - run: dockworker push --all-mirrors
```

Cache strategy:

| Layer               | Backend                      |
| ------------------- | ---------------------------- |
| Nix compile         | Attic / stevedores nix cache |
| APKO layers         | GHA cache + registry         |
| SBOM / attestations | OCI referrers                |

---

## Security & governance

| Gate               | Rule                                                      |
| ------------------ | --------------------------------------------------------- |
| No Dockerfiles     | Still enforced (stevedores-org / stevedores-org)                |
| `flake-or-nothing` | Required when `engine = nix` or `hybrid`                  |
| APKO config        | `apko.yaml` or generated from TOML — no silent defaults   |
| Warden             | Scan final OCI tarball; APKO SPDX merged into attestation |
| Provenance         | SLSA + SBOM on all prod spoke images                      |

GPU workloads (`[oci.gpu]`) stay on NVIDIA CUDA bases until a Wolfi GPU story
exists; hybrid engine skips APKO for GPU targets initially.

---

## Migration roadmap

| Phase | Scope                  | Deliverable                                          | Status                                                  |
| ----- | ---------------------- | ---------------------------------------------------- | ------------------------------------------------------- |
| **0** | ADR + docs             | This doc, ADR 001, GitHub issues                     | ✅ PR #21                                               |
| **1** | dockworker-core router | Parse v2 schema, `dockworker plan`                   | ✅ #15                                                  |
| **2** | APKO engine            | `engine = apko` for Bun frontend                     | ✅ #16 (frontend still Nix in CI)                       |
| **3** | Hybrid engine          | `rust-backend` API via Nix → APKO                    | ✅ #17; CI hybrid build in `rust-backend-engine-ci.yml` |
| **4** | Fleet rollout          | Pilot `mom`, `ciso-agent`; update dockworker.ai templates | ⏳                                                      |
| **5** | Policy                 | Kyverno labels, org default `engine = hybrid`        | ⏳                                                      |

### Pilot targets

1. **`rust-backend`** (`dockworker-api`) — hybrid; single static binary
2. **Root frontend** — apko; Bun dist + nginx Wolfi package
3. **External:** `stevedores-org/mom`, `stevedores-org/ciso-agent`

---

## Decision matrix (quick reference)

| Scenario                   | Engine                          |
| -------------------------- | ------------------------------- |
| Rust agent, K8s deployment | **hybrid**                      |
| Complex Nix-only closure   | **nix**                         |
| Bun/React static site      | **apko**                        |
| GPU CUDA workload          | **nix** (CUDA base; APKO later) |
| Legacy until migrated      | **nix**                         |

---

## Open questions

1. **Generate vs hand-write `apko.yaml`?** → Generate by default; allow override file.
2. **Melange custom Wolfi packages?** → Defer to Phase 5+.
3. **Default branch / merge target?** → Implement on `feat/k8s-deployment`, promote with K8s work.
4. **Entrypoint duplication?** → TOML/apko canonical; remove from flake `config` when hybrid.

---

## References

- [ADR 001: Hybrid APKO + Nix](./adr/001-hybrid-apko-nix-engines.md)
- [Chainguard APKO](https://github.com/chainguard-dev/apko)
- [dockworker.ai OCI Standard #1440](https://github.com/stevedores-org/dockworker.ai/issues/1440)
- [stevedores-org/mom](https://github.com/stevedores-org/mom) — reference Nix OCI flake
- Existing parser: `rust-backend/crates/dockworker-core/src/config.rs`
