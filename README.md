> **New here?** Start with [`docs/GETTING_STARTED.md`](docs/GETTING_STARTED.md) — a first-hour guide for human developers (prerequisites, build, project structure, IDE setup, CI/CD, and making your first PR).

# Local CI Validation (MANDATORY)

All contributors must use the provided Makefile and actionlint to validate their changes locally before pushing or opening a PR.

## How to Validate Locally

1. **Run all checks:**

```bash
make test
```

2. **Rust workspace (mirrors Workspace Rust Checks CI):**

```bash
make lci
# Alias:
make local-ci
# If stevedores-org/local-ci CLI is installed, `make local-ci`
# uses `.local-ci.toml`; otherwise it falls back to tools/lci.
# Machine-readable output:
make lci-json
```

3. **Just check YAML workflows:**

```bash
make test-yaml
```

If you do not have actionlint installed:

```bash
brew install actionlint
```

For more details, see [docs/LOCAL_CI_VALIDATION.md](docs/LOCAL_CI_VALIDATION.md).

This workflow ensures that all documentation and YAML workflows are robust and error-free before merging to develop.

## Agent Pre-Commit

All agents must run the repo pre-commit checks before committing changes.

# **Grow Without Limits — Stevedores, Inc.**

## ---

[![Bun](https://img.shields.io/badge/Bun-1.3+-black?logo=bun&logoColor=white)](https://bun.sh)
[![Rust](https://img.shields.io/badge/Rust-1.80+-CE412B?logo=rust&logoColor=white)](https://www.rust-lang.org/)
[![Crossplane](https://img.shields.io/badge/Crossplane-Control%20Plane-0470FF?logo=crossplane&logoColor=white)](https://crossplane.io)
[![Kubernetes](https://img.shields.io/badge/Kubernetes-EKS%20%2F%20GKE-326CE5?logo=kubernetes&logoColor=white)](https://kubernetes.io)
[![Kustomize](https://img.shields.io/badge/Kustomize-v5+-1ABC9C?logo=kubernetes&logoColor=white)](https://kustomize.io)

**Mission**

**Deliver a 50–70% reduction in engineering time and operational overhead** through a hardened, metadata-driven **Minimum Viable Infrastructure (MVI)**. Grow Without Limits consolidates delivery onto **one EKS/GKE cluster** with **Kustomize-based multi-namespace isolation** across `stevedores-org-dev`, `stevedores-org-staging`, and `stevedores-org-prod` namespaces.

## **Autonomous Workflow Protocol**

When tasked with project maintenance or objective progression, follow this Algorithmic Logic loop:

1. **Poll & Prioritize**:
   - Use available tools to fetch the latest open GitHub Pull Requests and Issues.
   - Categorize by impact and urgency.

2. **Analyze & Engage**:
   - Review each item thoroughly.
   - Post relevant comments, code reviews, or technical feedback directly to the threads.

3. **Document**:
   - Update the primary GitHub Issue(s) with a concise summary of progress made and the current status of the objective.
   - This ensures the "Source of Truth" is always current.

4. **Iterate**:
   - Identify the next highest-priority action item to maintain momentum.
   - Propose or initiate the next logical file change or command.

5. **Exception Handling**:
   - If a task is blocked, requires credentials you lack, or needs human architectural input, **STOP** immediately.
   - Clearly define the blocker and ask the user for guidance.

## **Shared Agent State**

Stevedores AI utilizes a **Shared State Mechanism** to synchronize context across multiple IDE agents (Windsurf, Cursor, VSCode):

- **File**: `.stevedores/STATE.json` (git-ignored)
- **Purpose**: Tracks active agents, tasks, branch status, and compliance.
- **Protocol**: Managed by `stevedores-mcp-hub`, exposed via `mcp://stevedores-org/state`.
- **Security**: Local-only, file permissions 600.

## **CI/CD Quality Gates (Grow Without Limits Unified)**

The repository implements a 3-tier validation engine for all infrastructure changes:

1. **Level 1: Syntactic Build Test**: Validates that all Kustomize overlays can be built successfully (`kustomize build`).
2. **Level 2: Schema Validation**: Uses `kubeconform` to validate Kubernetes resources against official schemas.
3. **Level 3: Security & Policy Guardrails**: Uses `Checkov` to scan for security misconfigurations and policy violations.
4. **Secret Scanning**: Uses `Gitleaks` to prevent sensitive data from being committed.
5. **Label Compliance**: Ensures all resources have mandatory `dockworker.ai/environment`, `dockworker.ai/managed-by`, and `dockworker.ai/asset-id` labels.
6. **Gemini Code Review**: Automated AI code review for all Pull Requests (Issue #695).
7. **PR Merge Policy**: NO pull requests may be merged if there are failing CI checks or unresolved merge conflicts.
8. **Unit Test Coverage**: Coverage is enforced with a phased rollout via `.github/workflows/rust-coverage.yml` (75% threshold: warn on PRs/non-main pushes, block on `main` push).

**Declarative GitOps Policy**: All infrastructure changes must follow the declarative GitOps workflow. Imperative commands are prohibited. See [docs/DECLARATIVE_GITOPS_POLICY.md](docs/DECLARATIVE_GITOPS_POLICY.md).

## **Zero-Trust OIDC Authentication**

Stevedores AI implements **universal OIDC federation** for sovereign, zero-secret authentication across all environments:

### **AWS Hub (EKS) - IRSA**

- **IAM OIDC Provider**: GitHub Actions + EKS service accounts
- **Roles**: `stevedores-org-github-actions-role`, `stevedores-org-flux-controller-role`
- **Annotation**: `eks.amazonaws.com/role-arn: arn:aws:iam::${AWS_ACCOUNT_ID}:role/...`

### **GCP Spoke (GKE) - Workload Identity**

- **Workload Identity Pool**: `github-pool` with GitHub + EKS providers
- **Service Account**: `stevedores-org-sa@${GCP_PROJECT_ID}.iam.gserviceaccount.com`
- **Annotation**: `iam.gke.io/gcp-service-account: ...`

### **GitOps Flow**

1. **GitHub Actions** → OIDC → IAM Roles → Temporary Credentials
2. **EKS/GKE Pods** → IRSA/Workload Identity → Cloud Resources
3. **Zero Static Secrets** - All authentication is federated

These gates are enforced on every Pull Request to `develop` and `staging`.

## **Global Low-Cost Data Fabric (GLCDF)**

The **GLCDF** is a unified, globally distributed persistence layer designed for autonomous agents, optimized for extreme cost-efficiency and sovereign data control (Issue #541).

- **Storage Engine**: Azure Cosmos DB (Serverless/Provisioned Multi-region) + Azure Blob Storage.
- **Architecture**: Decoupled compute/storage with zero-copy ingest and local-first caching.
- **Cost Optimization**: 50-70% reduction in state storage costs compared to traditional NoSQL.
- **Latency Sovereignty**: Global distribution ensuring <100ms state retrieval for agents worldwide.
- **Governance**: Integrated with `warden` for PII/Secret scrubbing and `zen` for governance.
- **Client Library**: `packages/glcdf-client/` - Python async client with lazy loading and local caching.

### Quick Start (glcdf-client)

Client libraries available in Rust and TypeScript for agent state management.

- **Build Once, Promote Often**: All container images are built and mirrored to all clouds by Dockworker.ai, ensuring a single cryptographic digest. Production is promoted by SHA.
- **Target Branch**: All development PRs must target the `develop` branch.
- `.github/workflows/`: Consolidated intelligent orchestrators (Issue #440)
- `dockworker.toml`: Sovereign Build Manifest (Issue #439)
- `crossplane/hub/deploy/overlays/gcp/`: GCP hub control-plane + infra (PRIMARY Operational Hub)
- `crossplane/hub/deploy/overlays/azure/`: Azure hub control-plane + infra (In Provisioning)
- **Production**: Updates to `main` are for production stabilization and promotion.

* **Control Plane (Private Hub)**: `private-stevedores-org` (Zero-Secret, SOPS-Encrypted).
* **Workload Plane (Public Spoke)**: `stevedores-org` (Application Manifests, Open-Source compatible).
* **Sync Mechanism**: Flux CD bootstrapped to `private-stevedores-org`.
* **Single EKS/GKE cluster** with `stevedores-org-dev`, `stevedores-org-staging`, and `stevedores-org-prod` namespaces.
* **Kustomize overlays** per environment (Spoke-managed).
* **Crossplane** as infrastructure control plane.
* **Modern runtimes**: Rust (Backend/Core), Bun (Frontend).
* **Tooling**: Rust (MANDATORY - Rust-or-Bust policy for all backend components), Bun (Frontend), Infrastructure Cleanup (`scripts/aws-cleanup.sh`).
* **Performance Sovereignty**: Bolt ⚡ persona ensures sub-100ms latency and maximum cost-efficiency.
* **Unified Organization**: High-value AI/Agentic repositories consolidated from legacy orgs (see [Repository Migration Audit](docs/STEVEI101_REPO_MIGRATION_AUDIT.md)).
* **Global Low-Cost Data Fabric (GLCDF)**: Multi-region, Azure-optimized persistence layer for sovereign agent state and long-term memory (Issue #541).

## **Key Operational Agents**

Stevedores AI includes several autonomous agents for operational excellence:

- **SRE Auto-Remediation Agent** (`ai-agents/sre-agent-rs/`): Rust-based Kubernetes pod failure detection with AI-driven remediation using GPT-4o via Rig framework
- **Drift Enforcer Agent** (`ai-agents/drift-enforcer/`): Multi-cloud resource sprawl detection and automated decommissioning
- **Workflow Sentinel** (`ai-agents/workflow-sentinel-rs/`): High-performance GitHub Actions linter implemented in Rust
- **PR Review Agent** (`ai-agents/ai-agent-pr-review/`): Automated code review with Gemini integration
- **Cloudflare DNS Agent** (`ai-agents/cloudflare-dns-agent/`): Multi-cloud DNS synchronization across AWS Route53, GCP Cloud DNS, and Azure DNS

For complete agent documentation, see [AGENTS.md](AGENTS.md).

## **Directory Structure**

```plaintext
crossplane/hub/deploy/          # Unified hub infrastructure (Issue #472)
  ├── base/                     # Shared infrastructure APIs
  └── overlays/{aws,azure,gcp}/ # Cloud-specific + app-agents
crossplane/spoke/apps/          # Spoke workloads (23 apps + 5 hub agents)
apps/                           # Deployable applications (23 total)
  ├── automation-hub/           # Cloudflare Workers (OIDC hub + CI automation)
  ├── stevedores-org/                 # Stevedores AI application parent
  │   ├── frontend/             # React frontend (Bun)
  │   └── deploy/               # Deployment manifests (Flux/Kustomize)
  ├── dockworker-ai/            # Dockworker AI application parent
  │   ├── frontend/             # React frontend (Bun)
  │   ├── backend/              # Rust backend
  │   └── worker/               # Rust worker
  ├── api/                      # Rust backend
  ├── cloudflare-dns-agent/     # DNS Sync Agent (Rust)
  ├── cloudflare-edge-discovery/ # Edge Discovery Worker (TypeScript)
  └── [17 more applications]
ai-agents/                      # Autonomous Agents (Rust)
  ├── aiops-agent/              # AIOps Auto-Remediation
  ├── ai-agent-cleaner/         # Security scanner
  ├── ai-agent-pr-review/       # CI gatekeeper
  ├── sre-agent/                # SRE Auto-Remediation
  └── agent-registry/           # FastA2A Agent Registry Service
packages/                       # Reusable libraries ONLY
  ├── glcdf-client/             # Global Low-Cost Data Fabric client (Rust/TS)
  ├── stevedores-mcp-hub/            # MCP tools hub
  └── ai-agent-cleaner/         # Cleaner library
templates/                      # Satellite repository templates (7-File Rule, CI/CD)
terraform/                      # Legacy infrastructure (Terraform Cloud)
```

### **Stevedores AI Multi-Cloud Mesh (Active Satellites)**

| Satellite                   | Role                                   | Primary Cloud | Status    |
| :-------------------------- | :------------------------------------- | :------------ | :-------- |
| **gitlab-container-builds** | Sovereign Agent Builder & CI Templates | GitLab        | ✅ Active |
| **automation-hub**          | Centralized Cloudflare Workers         | Cloudflare    | ✅ Active |
| **stevedores-aks-hub**           | Azure Hub Control Plane                | Azure         | ✅ Active |

| Satellite                  | Cloud | Region      | Endpoint                | Status          | Logistcs                     |
| :------------------------- | :---- | :---------- | :---------------------- | :-------------- | :--------------------------- |
| **stevedores-aks-hub**          | Azure | eastus2     | `api.dockworker.ai`          | ✅ Active (Hub) | Flux/Crossplane              |
| **<GCP_GKE_CLUSTER_NAME>** | GCP   | us-central1 | `<GCP_GKE_LB_IP>`       | ✅ Active (GCP) | Flux/GKE                     |
| **dockworker-ai**          | AWS   | us-east-2   | `dockworker.dockworker.ai`   | ✅ Active       | Container packaging platform |
| **financial-agent-spoke**  | GCP   | us-central1 | `email.dockworker.ai`        | ⚠️ Migrating    | App+SQL Overlay              |
| **ai-agent-core**          | AWS   | us-east-2   | `core.dockworker.ai`         | ✅ Active       | Flux/Crossplane              |
| **stevedores-crawler**          | GCP   | us-central1 | `crawler.dockworker.ai`      | ✅ Active       | Playwright/Flux              |
| **YouTube**                | N/A   | N/A         | `youtube.com/@stevedores-org` | ✅ Active       | Community Link               |

## **Satellite Repositories**

Stevedores AI uses a **hub-and-spoke architecture** where application source code lives in separate **satellite repositories**, while this hub repository manages deployment manifests and infrastructure:

### **Active Satellite Repositories**

| Repository                                                                       | Purpose                                          | Registry              | Status    |
| -------------------------------------------------------------------------------- | ------------------------------------------------ | --------------------- | --------- |
| logistics-supervisor-api                                                         | Container packaging platform                     | AWS ECR               | ✅ Active |
| financial-agent-spoke                                                            | Intelligent email response                       | AWS ECR               | ✅ Active |
| [ai-agents-core](https://github.com/stevedores-org/ai-agents-core)                     | Centralized agent framework                      | AWS ECR               | ✅ Active |
| [stevedores-crawler](https://github.com/stevedores-org/stevedores-crawler)                       | Site crawler & screenshotter                     | GCP Artifact Registry | ✅ Active |
| [cloudflare-dns-agent](apps/cloudflare-dns-agent/README.md)                      | Multi-Cloud DNS Sync Agent                       | ECR/GAR/ACR           | ✅ Active |
| [cloudflare-edge-discovery](apps/cloudflare-edge-discovery/README.md)            | Edge Discovery Worker (Hyperdrive)               | Cloudflare Workers    | ✅ Active |
| [dockworker.ai](https://github.com/stevedores-org/dockworker.ai)                                 | Hub repository (Crossplane/Flux)                 | AWS ECR               | ✅ Active |
| [agentnav](https://github.com/stevedores-org/agentnav)                                 | Agentic Navigation module                        | N/A                   | ✅ Active |
| [product-mindset](https://github.com/stevedores-org/product-mindset)                   | Product Mindset analytics                        | N/A                   | ✅ Active |
| [cursor-agent-rules](https://github.com/stevedores-org/cursor-agent-rules)             | Automated AI-Code Review                         | N/A                   | ✅ Active |
| [autonomous-sre-agent](https://github.com/stevedores-org/autonomous-sre-agent)         | Sovereign SRE drift detection + auto-remediation | N/A                   | ✅ Active |
| [gcp-conversation-service](https://github.com/stevedores-org/gcp-conversation-service) | Gemini Integration hub                           | GCP Cloud Run         | ✅ Active |
| [email-triage](https://github.com/stevedores-org/email-triage)                         | Automated email triage                           | N/A                   | ✅ Active |
| [antigravity-ide-tracker](https://github.com/stevedores-org/antigravity-ide-tracker)   | IDE/Dev workflow tracking                        | N/A                   | ✅ Active |
| [not-sure](https://github.com/stevedores-org/not-sure)                                 | Migration of stevei101/not-sure                  | N/A                   | ✅ Active |

### **Setting Up New Satellites**

All container builds and multi-cloud pushes are now handled by Dockworker.ai, ensuring a single cryptographic digest across AWS, GCP, and Azure. See `dockworker.toml` for configuration and `.github/workflows/dockworker-sync.yml` for the workflow.

**Org policy — never `Dockerfile`:** stevedores-org and stevedores-org build images with **Nix OCI** (`flake.nix`) + **dockworker.ai**, not hand-written Dockerfiles. Do not add or restore `Dockerfile` / `docker build`; see the 6-file instruction set (`.cursorrules`, `AGENTS.md`, etc.) for agents.

## Packaging UI (PackagingWizard)

The frontend **PackagingWizard** (`components/PackagingWizard.tsx`) and fleet **PackageModal** let users pick a build engine (Nix / APKO / Hybrid / Auto), preview `dockworker plan` output, and inspect generated `apko.yaml` before packaging.

| API                  | Purpose                                           |
| -------------------- | ------------------------------------------------- |
| `POST /package/plan` | Dry-run build plan JSON (engine, layers, summary) |
| `POST /package`      | Package response + warden/SBOM compliance preview |

Set `VITE_DOCKWORKER_API_URL` (default `http://localhost:8080`) for local dev. See [docs/ARCHITECTURE_HYBRID_APKO_NIX.md](docs/ARCHITECTURE_HYBRID_APKO_NIX.md) § Frontend.

### **Automation & Infrastructure Satellites**

**Cloudflare Workers** are managed in the **automation-hub** repository:

- **Repository**: [stevedores-org/automation-hub](https://github.com/stevedores-org/automation-hub)
- **Workers**: `automation-hub` (CI automation), `stevedores-edge-discovery` (agent discovery via Hyperdrive)
- **Private RAG (Issue #565)**: R2 bucket + Vectorize for agent knowledge grounding
  - Endpoints: `/api/rag/search`, `/api/vectorize/trigger`, `/api/vectorize/status`
  - R2 Bucket: `stevedores-private-rag-prod`
  - Vectorize Index: `stevedores-private-knowledge` (768 dims, bge-base-en-v1.5)
- **Deployment**: Uses Wrangler CLI (`wrangler deploy`)
- **Related Issues**: #589 (Edge Discovery), #542 (CI Automation), #565 (Private RAG)

**GitLab CI/CD** configurations are managed in the **gitlab-container-builds** repository:

- **Repository**: [stevedores-org/gitlab-container-builds](https://github.com/stevedores-org/gitlab-container-builds)
- **Purpose**: GitLab CI/CD pipelines for container builds and multi-cloud mirroring
- **Related**: GitLab pull mirroring setup (see `docs/GITLAB_MIRROR_SETUP.md`)

## **Development Standards**

### **The 7-File Rule (Documentation as Infrastructure)**

Treating documentation as infrastructure ensures all AI assistants (Cursor, Windsurf, Copilot) operate with synchronized context, preventing schema drift and maintaining the **Sovereign Knowledge Fabric.**

**Mandatory Context Files:**

1. **`.cursorrules`**: Local IDE rules.
2. **`AGENTS.md`**: A2A Protocol and Agent capabilities.
3. **`CLAUDE.md`**: Build/test commands and project context.
4. **`README.md`**: High-level project map.
5. **`ARCH_PRESERVE.md`**: Architectural preservation rules.
6. **`.github/copilot-instructions.md`**: GitHub Copilot context.
7. **`.github/system-instruction.md`**: Global "Sovereign Intelligence" standards.

**When to update:**

- New features added to `apps/` or `app-agents/`
- Changes to deployment patterns, build commands, or infrastructure
- New standards, conventions, or governance policies

### **Agent Workflow (Autonomous Operation Loop)**

When working autonomously, agents follow this algorithmic loop:

1. **Poll & Prioritize**: Fetch the latest open GitHub Pull Requests and Issues.
2. **Analyze & Engage**: Review each item and post relevant comments or actionable feedback.
3. **Document**: Update the primary GitHub Issue(s) with a concise summary of progress made and current status.
4. **Iterate**: Identify the next highest-priority action item to maintain momentum.
5. **Exception Handling**: If a task is blocked or requires human input, stop and ask for guidance immediately.

### **Pull Request Requirements**

- **Labeling**: Apply a label for the **worker/agent** (e.g., `codex`, `claude`, `antigravity`, `vs-code`, `jules`, `gemini-cli`).
  - Create label if needed: `gh label create <agent-name>`
  - Apply to PR: `gh pr edit <pr-number> --add-label <agent-name>`
- **Base Branch**: All PRs must target the `develop` branch.
- **Documentation Sync**: Every PR must include updates to the **7-File Rule** if architectural changes are made.
- **Terraform Hygiene**: Run `terraform fmt` and `terraform validate` before pushing changes.

## **Infrastructure & Deployment**

### **GitOps Architecture (Flux + ArgoCD + Crossplane + ESO)**

Grow Without Limits uses a **declarative GitOps model** with clear separation of concerns:

- **Flux CD**: Primary GitOps engine for cluster bootstrapping and application delivery.
- **ArgoCD**: Visual orchestrator for multi-cluster workload management.
- **Crossplane**: Control plane for managing cloud resources (AWS, GCP, Azure) as Kubernetes objects.
- **External Secrets Operator (ESO)**: Secure secret injection from AWS Secrets Manager/Azure Key Vault.

For detailed policy, see [docs/DECLARATIVE_GITOPS_POLICY.md](docs/DECLARATIVE_GITOPS_POLICY.md).

### **Production DNS (dockworker.ai)**

- **Source of truth**: [`stevedores-org/infra-code`](https://github.com/stevedores-org/infra-code) Crossplane Cloudflare records — not the CF dashboard
- **Docs**: [docs/DNS.md](docs/DNS.md), [docs/TLS_SETUP.md](docs/TLS_SETUP.md), [docs/OUTAGE_RUNBOOK.md](docs/OUTAGE_RUNBOOK.md)
- **Smoke test**: `./scripts/dns-smoke-test.sh` — run before DNS changes; distinguishes 404 (drift) vs 503 (no backends)
- **Incident**: [Issue #10](https://github.com/stevedores-org/dockworker.ai/issues/10) — 2026-06-08 CF DNS pointed at stale GCP origin

## **Official Contact Information**

- **Contact**: `community@stevedores.org` - Official email for all external communications
- **Policy**: Only publish `community@stevedores.org` in documentation and UI. Never publish personal or alternative email addresses.
