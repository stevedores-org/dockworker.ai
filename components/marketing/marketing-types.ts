export interface ComparisonFeature {
  id: string;
  name: string;
  category: 'dev' | 'compile' | 'packaging';
  description: string;
  legacyStatus: {
    title: string;
    description: string;
    badge: string;
    details: string[];
    speedRating: 'slow' | 'medium';
    parityRating: 'none' | 'low';
  };
  dockworkerStatus: {
    title: string;
    description: string;
    badge: string;
    details: string[];
    speedRating: 'fast' | 'insane';
    parityRating: 'perfect';
  };
  metrics: {
    legacyLabel: string;
    legacyValue: number;
    dockworkerLabel: string;
    dockworkerValue: number;
    unit: string;
  };
}

export interface TechStackTemplate {
  id: string;
  name: string;
  icon: string;
  version: string;
  apkoYaml: string;
  flakeNix: string;
  legacyInstructions: string;
  buildTimeLegacy: string;
  buildTimeDockworker: string;
  containerSizeLegacy: string;
  containerSizeDockworker: string;
}

export const COMPARISON_FEATURES: ComparisonFeature[] = [
  {
    id: 'local-dev',
    name: 'Local Dev Environments',
    category: 'dev',
    description:
      'Setting up sandboxed tooling that mirrors production is standard practice, but local setups are traditionally a nightmare to manage or enforce.',
    legacyStatus: {
      title: 'Drop Nix Entirely (Manual)',
      description:
        'Developers individually configure active tooling (rustup, local Node versions, native SDKs) on their machines.',
      badge: 'Manual, Imperative & Brittle',
      details: [
        "Inconsistent compiler versions causes 'works on my machine' errors",
        'Manual brew / apt updates trigger unexpected global upgrades',
        'Takes hours of onboarding time to clean and rebuild native binaries for new devs'
      ],
      speedRating: 'slow',
      parityRating: 'none'
    },
    dockworkerStatus: {
      title: 'Hybrid (Nix-backed Shell)',
      description:
        'An automated, hermetic local dev environment bootstrapped by local nix develop.',
      badge: 'One-Command Boot (Hermetic)',
      details: [
        'Identical workspace compilers, libraries, and utilities locked by lockfile',
        'Instant zero-friction environments starting in seconds',
        'Zero interference with global machine packages or paths'
      ],
      speedRating: 'insane',
      parityRating: 'perfect'
    },
    metrics: {
      legacyLabel: 'Manual Setup Time (New Dev)',
      legacyValue: 120, // 120 minutes
      dockworkerLabel: 'Nix Shell Setup Time',
      dockworkerValue: 3.5, // 3.5 seconds
      unit: 'or' // we can write custom logic to display it beautifully
    }
  },
  {
    id: 'build-compilation',
    name: 'Code Compilation Rules',
    category: 'compile',
    description:
      'How source files are compiled into intermediate packages. Incremental changes should be atomic and strictly reproducible.',
    legacyStatus: {
      title: 'Drop Nix Entirely (Standard Build)',
      description:
        'Direct invocation of toolchain builders (e.g. standard cargo build or npm build).',
      badge: 'Dirty Environment Caching',
      details: [
        'Compiler accesses arbitrary global systems or state',
        'Dynamic dependencies fetched via unstable CDNs can fail unpredictably',
        'Nondeterministic binaries compiled locally differ slightly from CI ones'
      ],
      speedRating: 'medium',
      parityRating: 'low'
    },
    dockworkerStatus: {
      title: 'Hybrid (Nix Build)',
      description: 'Hermetic sandbox building via nix build. Absolute isolation of filesystems.',
      badge: '100% Deterministic & Cached',
      details: [
        'Sandbox blocks uncontrolled internet calls during compilation',
        'Pure build ensures exact binary hashes matching production CI builds',
        'Shared binary cache speeds up team compilation significantly'
      ],
      speedRating: 'fast',
      parityRating: 'perfect'
    },
    metrics: {
      legacyLabel: 'Typical Re-build Integrity',
      legacyValue: 40, // 40% parity (often dirty)
      dockworkerLabel: 'Hermetic Sandbox Parity',
      dockworkerValue: 100, // 100% parity
      unit: '%'
    }
  },
  {
    id: 'k8s-packaging',
    name: 'K8s Container Packaging',
    category: 'packaging',
    description:
      'Packaging binaries into container images for deployment targets with minimal footprint and zero security vulnerabilities.',
    legacyStatus: {
      title: 'Drop Nix Entirely (Standard Apko)',
      description: 'Running standard apko over external artifacts without upstream guarantees.',
      badge: 'Disjointed Manifests',
      details: [
        'Manual pipeline gluing compiled files to the packaging stage',
        'No continuous cryptographic trace from code line to package store',
        'Rebuilding containers requires coordinating multi-stage files'
      ],
      speedRating: 'medium',
      parityRating: 'low'
    },
    dockworkerStatus: {
      title: 'Hybrid (Nix-declared Apko)',
      description:
        'Dockworker 4.0 seamlessly binds Nix inputs into declarative Apko structures with native, multi-platform targets.',
      badge: 'Cryptographic Supply Chain Trace',
      details: [
        'Nix derivations map securely directly into apko inputs in milliseconds',
        'Zero overhead: native multi-arch builds (amd64 + arm64) compiled concurrently',
        'Produces ultra-distroless images with absolute zero vulnerability CVE clutter'
      ],
      speedRating: 'insane',
      parityRating: 'perfect'
    },
    metrics: {
      legacyLabel: 'Standard Base Image CVEs',
      legacyValue: 84, // CVEs
      dockworkerLabel: 'Dockworker Pure Distroless CVEs',
      dockworkerValue: 0, // Zero CVEs
      unit: ' CVEs'
    }
  }
];

export const TECH_STACKS: TechStackTemplate[] = [
  {
    id: 'rust',
    name: 'Rust / Cargo',
    icon: 'Wheat',
    version: 'Rustc 1.78.0',
    apkoYaml: `contents:
  packages:
    - alpine-keys
    - alpine-baselayout
    - ca-certificates-bundle
    - libgcc
entrypoint:
  command: /usr/local/bin/dockworker-app
environment:
  PATH: /usr/sbin:/usr/bin:/sbin:/bin
  RUST_LOG: info`,
    flakeNix: `{
  description: "Dockworker 4.0 Rust Hermetic Dev Env";
  inputs = {
    nixpkgs.url = "github:nixos/nixpkgs/nixos-unstable";
    flake-utils.url = "github:numtide/flake-utils";
  };
  outputs = { self, nixpkgs, flake-utils }:
    flake-utils.lib.eachDefaultSystem (system:
      let
        pkgs = nixpkgs.legacyPackages.\${system};
      in {
        devShells.default = pkgs.mkShell {
          buildInputs = with pkgs; [
            rustc
            cargo
            libiconv
            openssl
            apko
          ];
        };
      });
}`,
    legacyInstructions: `# Manual Setup Instructions
1. Install rustup: curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
2. Run rustup default stable
3. Check version: rustc --version (ensure matching project)
4. Ensure target addition: rustup target add x86_64-unknown-linux-musl
5. Install apko CLI manually via brew or download static binaries
6. Build app: cargo build --release --target=x86_64-unknown-linux-musl
7. Package: apko build apko.yaml dockworker-rust:latest out.tar`,
    buildTimeLegacy: '4m 12s',
    buildTimeDockworker: '48s (Cached)',
    containerSizeLegacy: '382MB (Ubuntu-base)',
    containerSizeDockworker: '12.4MB (Pure Distroless)'
  },
  {
    id: 'go',
    name: 'Go Lang',
    icon: 'Cpu',
    version: 'Go 1.22.3',
    apkoYaml: `contents:
  packages:
    - alpine-keys
    - alpine-baselayout
    - ca-certificates
entrypoint:
  command: /app/server
environment:
  PORT: "8080"`,
    flakeNix: `{
  description: "Dockworker 4.0 Go Hermetic Environment";
  inputs = {
    nixpkgs.url = "github:nixos/nixpkgs/nixpkgs-unstable";
  };
  outputs = { self, nixpkgs }: {
    devShells.x86_64-linux.default = let
      pkgs = nixpkgs.legacyPackages.x86_64-linux;
    in pkgs.mkShell {
      packages = [ pkgs.go_1_22 pkgs.gopls pkgs.apko ];
    };
  };
}`,
    legacyInstructions: `# Manual Setup Instructions
1. Go to golang.org/doc/install and download installer
2. Set configuration paths: export GOPATH=$HOME/go
3. Download specific Go version if mismatch is found
4. Build binary statically: CGO_ENABLED=0 GOOS=linux go build -o server .
5. Pack using local apko toolchain`,
    buildTimeLegacy: '1m 45s',
    buildTimeDockworker: '18s (Nix Sandboxed)',
    containerSizeLegacy: '245MB (Golang-base)',
    containerSizeDockworker: '7.8MB (Pure Distroless)'
  },
  {
    id: 'node',
    name: 'Node.js',
    icon: 'Layers',
    version: 'Node v20.12.0',
    apkoYaml: `contents:
  packages:
    - alpine-keys
    - alpine-baselayout
    - nodejs-20
    - yarn
entrypoint:
  command: /usr/bin/node /app/dist/index.js
environment:
  NODE_ENV: production`,
    flakeNix: `{
  description: "Dockworker 4.0 Hermetic Node Environment";
  inputs = {
    nixpkgs.url = "github:nixos/nixpkgs/nixos-unstable";
  };
  outputs = { self, nixpkgs }: let
    pkgs = nixpkgs.legacyPackages.x86_64-linux;
  in {
    devShells.x86_64-linux.default = pkgs.mkShell {
      buildInputs = [
        pkgs.nodejs-20_x
        pkgs.yarn
        pkgs.apko
      ];
    };
  };
}`,
    legacyInstructions: `# Manual Setup Instructions
1. Setup node version manager: curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash
2. Restart terminal, run nvm install 20.12.0 && nvm use 20.12.0
3. Lock yarn package manager: corepack enable
4. Compile source: yarn build
5. Bundle server node_modules and output files securely`,
    buildTimeLegacy: '3m 30s',
    buildTimeDockworker: '52s (Nix sandbox cached)',
    containerSizeLegacy: '890MB (Node-Official)',
    containerSizeDockworker: '42.1MB (Stripped Distroless)'
  },
  {
    id: 'bun',
    name: 'Bun / TypeScript Frontend',
    icon: 'Layers',
    version: 'Bun v1.1.14',
    apkoYaml: `contents:
  packages:
    - alpine-keys
    - alpine-baselayout
    - ca-certificates-bundle
entrypoint:
  command: /usr/local/bin/bun run /app/src/index.ts
environment:
  NODE_ENV: production
  BUN_ENV: production`,
    flakeNix: `{
  description: "Dockworker 4.0 Hermetic Bun/TypeScript Dev Env";
  inputs = {
    nixpkgs.url = "github:nixos/nixpkgs/nixos-unstable";
    flake-utils.url = "github:numtide/flake-utils";
  };
  outputs = { self, nixpkgs, flake-utils }:
    flake-utils.lib.eachDefaultSystem (system:
      let
        pkgs = nixpkgs.legacyPackages.\${system};
      in {
        devShells.default = pkgs.mkShell {
          buildInputs = with pkgs; [
            bun
            apko
          ];
        };
      });
}`,
    legacyInstructions: `# Manual Setup Instructions
1. Install Bun: curl -fsSL https://bun.sh/install | bash
2. Update path profile manually: export BUN_INSTALL="$HOME/.bun"
3. Run project installation: bun install
4. Run project build step: bun run build
5. Configure apko YAML contents pointing to bun environment packages`,
    buildTimeLegacy: '1m 15s',
    buildTimeDockworker: '12s (Bun Cache)',
    containerSizeLegacy: '450MB (Bun-Official)',
    containerSizeDockworker: '28.5MB (Pure Distroless)'
  }
];
