# dockworker.ai

Autonomous DevOps agents for container orchestration and Git hygiene.

## Overview

dockworker.ai provides a suite of AI-powered agents that automate common DevOps tasks:

- **Custodian Agent**: Automated Git branch cleanup and repository hygiene
- **Packaging Agent**: Container image generation from source code
- **Compliance Agent**: Policy validation and security checks

### Build engines (v2)

OCI images are built via `dockworker.toml` using one of three engines:

| Engine   | Description                                                                                       |
| -------- | ------------------------------------------------------------------------------------------------- |
| `nix`    | Nix flake compiles and produces OCI (legacy default)                                              |
| `apko`   | APKO assembles OCI from staged artifacts (`apko` CLI required for `dockworker build`, not `plan`) |
| `hybrid` | Nix compile → APKO pack (**default for new K8s Rust services**)                                   |

Architecture: [docs/ARCHITECTURE_HYBRID_APKO_NIX.md](../docs/ARCHITECTURE_HYBRID_APKO_NIX.md)

## Quick Start

### Prerequisites

- Rust 1.75+ (or use Nix)
- GitHub token or GitHub App credentials

### Build

```bash
# Using Cargo
cargo build --release

# Using Nix
nix build .#dockworker-api
nix build .#dockworker-cli
```

### Run the API Server

```bash
# Set authentication (choose one)
export GITHUB_TOKEN=ghp_your_token

# Or use GitHub App (recommended)
export GITHUB_APP_ID=2665041
export GITHUB_INSTALLATION_ID=104427264
export GITHUB_APP_PRIVATE_KEY="$(cat /path/to/key.pem)"

# Start the server
cargo run --bin dockworker-api
```

### Run the CLI

```bash
# Validate a dockworker.toml file
cargo run --bin dockworker -- validate ./dockworker.toml

# Initialize a new project
cargo run --bin dockworker -- init
```

## Agents

### Custodian Agent

Automatically manages repository health by purging stale and merged branches.

```bash
# Analyze branches via API
curl -X POST http://localhost:3000/api/v1/custodian/analyze \
  -H "Content-Type: application/json" \
  -d '{"repository": "stevedores-org/dockworker.ai"}'

# Purge stale branches (dry-run)
curl -X POST http://localhost:3000/api/v1/custodian/purge \
  -H "Content-Type: application/json" \
  -d '{
    "repositories": ["stevedores-org/dockworker.ai"],
    "dry_run": true,
    "max_age_days": 90
  }'
```

Features:

- Identifies branches older than N days (default: 90)
- Detects merged branches via GitHub compare API
- Protects important branches (main, master, develop, release/_, hotfix/_)
- Supports dry-run mode for safe testing
- Authenticates via GitHub App or personal token

See [docs/github-app-auth.md](docs/github-app-auth.md) for authentication setup.

## Configuration

Create a `dockworker.toml` file in your repository:

```toml
[project]
name = "my-service"
version = "1.0.0"

[build]
runtime = "python"
entry_point = "app.main:app"

[deploy]
replicas = 2
port = 8080

[deploy.resources]
cpu = "500m"
memory = "512Mi"
```

## API Endpoints

| Method | Path                          | Description                 |
| ------ | ----------------------------- | --------------------------- |
| GET    | `/health`                     | Health check                |
| GET    | `/api/v1/agent-card`          | Get agent capabilities      |
| POST   | `/api/v1/custodian/analyze`   | Analyze repository branches |
| POST   | `/api/v1/custodian/purge`     | Purge stale/merged branches |
| POST   | `/api/v1/packaging/generate`  | Generate container image    |
| POST   | `/api/v1/compliance/validate` | Validate configuration      |

## Project Structure

```
dockworker-ai-rust/
├── crates/
│   ├── dockworker-api/     # HTTP API server (Axum)
│   ├── dockworker-cli/     # Command-line interface
│   └── dockworker-core/    # Shared types and agents
├── docs/                   # Documentation
├── flake.nix              # Nix flake for builds
└── Cargo.toml             # Workspace configuration
```

## Development

### Using Nix (Recommended)

```bash
# Enter development shell
nix develop

# Build all packages
nix build

# Run checks
nix flake check
```

### Using Cargo

```bash
# Run tests
cargo test

# Run with hot reload
cargo watch -x run --bin dockworker-api

# Format code
cargo fmt

# Lint
cargo clippy
```

## Deployment

### Docker / OCI Image

```bash
# Build OCI image via Nix (no Dockerfile needed)
nix build .#oci-image

# Load into Docker
docker load < result

# Run
docker run -p 3000:3000 \
  -e GITHUB_APP_ID=2665041 \
  -e GITHUB_INSTALLATION_ID=104427264 \
  -e GITHUB_APP_PRIVATE_KEY="$KEY" \
  dockworker-api:latest
```

### Kubernetes

See the deployment manifests in the `k8s/` directory (coming soon).

## License

MIT License - see [LICENSE](LICENSE) for details.

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing`)
3. Commit your changes
4. Push to the branch
5. Open a Pull Request

## Links

- [GitHub Repository](https://github.com/stevedores-org/dockworker.ai)
- [Issue Tracker](https://github.com/stevedores-org/dockworker.ai/issues)
- [dockworker.ai](https://dockworker.ai)
