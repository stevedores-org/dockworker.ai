{
  description = "dockworker.ai - AI agent packaging and OCI container orchestration";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    flake-utils.url = "github:numtide/flake-utils";

    # Rust toolchain
    rust-overlay = {
      url = "github:oxalica/rust-overlay";
      inputs.nixpkgs.follows = "nixpkgs";
    };

    # Crane for Rust builds
    crane = {
      url = "github:ipetkov/crane";
    };

    # Attic for Nix binary cache
    attic = {
      url = "github:zhaofengli/attic";
      inputs.nixpkgs.follows = "nixpkgs";
    };
  };

  outputs = { self, nixpkgs, flake-utils, rust-overlay, crane, attic }:
    flake-utils.lib.eachDefaultSystem (system:
      let
        overlays = [ (import rust-overlay) ];
        pkgs = import nixpkgs {
          inherit system overlays;
        };

        # Use stable Rust with specific version
        rustToolchain = pkgs.rust-bin.stable.latest.default.override {
          extensions = [ "rust-src" "rust-analyzer" ];
          targets = [ "x86_64-unknown-linux-musl" "aarch64-unknown-linux-musl" ];
        };

        # Create crane lib with our toolchain
        craneLib = (crane.mkLib pkgs).overrideToolchain rustToolchain;

        # Common arguments for all crates
        commonArgs = {
          src = craneLib.cleanCargoSource ./.;
          strictDeps = true;

          buildInputs = with pkgs; [
            openssl
          ] ++ pkgs.lib.optionals pkgs.stdenv.isDarwin [
            pkgs.darwin.apple_sdk.frameworks.Security
            pkgs.darwin.apple_sdk.frameworks.SystemConfiguration
          ];

          nativeBuildInputs = with pkgs; [
            pkg-config
          ] ++ pkgs.lib.optionals pkgs.stdenv.isLinux [
            mold
          ];
        };

        # Build dependencies separately for caching. Scope the API crate so
        # hybrid CI (dockworker-api-static) doesn't rebuild deps for the
        # entire workspace on every lockfile change.
        cargoArtifacts = craneLib.buildDepsOnly (commonArgs // {
          cargoExtraArgs = "-p dockworker-api";
        });

        apiPackageArgs = commonArgs // {
          inherit cargoArtifacts;
          pname = "dockworker-api";
          cargoExtraArgs = "-p dockworker-api";
          doCheck = false;
        };

        # Build all crates
        dockworker = craneLib.buildPackage (commonArgs // {
          cargoArtifacts = craneLib.buildDepsOnly commonArgs;
          doCheck = true;
        });

        # Build individual binaries
        dockworker-api = craneLib.buildPackage apiPackageArgs;

        dockworker-cli = craneLib.buildPackage (commonArgs // {
          cargoArtifacts = craneLib.buildDepsOnly (commonArgs // {
            cargoExtraArgs = "-p dockworker-cli";
          });
          pname = "dockworker-cli";
          cargoExtraArgs = "-p dockworker-cli";
          doCheck = false;
        });

        # Static builds for containers (musl). release-fast keeps CI hybrid
        # compiles under the 8-minute target without full LTO.
        staticCargoArtifacts = craneLib.buildDepsOnly (commonArgs // {
          cargoExtraArgs = "-p dockworker-api";
          CARGO_BUILD_TARGET = "x86_64-unknown-linux-musl";
          CARGO_BUILD_RUSTFLAGS = "-C target-feature=+crt-static";
        });

        dockworker-api-static = craneLib.buildPackage (apiPackageArgs // {
          cargoArtifacts = staticCargoArtifacts;
          pname = "dockworker-api-static";
          CARGO_PROFILE = "release-fast";
          CARGO_BUILD_TARGET = "x86_64-unknown-linux-musl";
          CARGO_BUILD_RUSTFLAGS = "-C target-feature=+crt-static";
        });

        # Version info
        version = "0.1.0";
        gitRevision = self.shortRev or self.dirtyShortRev or "dirty";

        # OCI Image for dockworker-api (no Dockerfile!)
        #
        # Hybrid pilot (#19): under `engine = "hybrid"` in dockworker.toml, APKO
        # owns K8s OCI assembly and Nix only compiles `dockworker-api-static`.
        # This Nix-built image is retained as the legacy/production path until the
        # production deploy (deploy-rust-backend.yaml) is cut over to APKO by an
        # operator. The redundant `oci-image-minimal` / `oci-image-stream`
        # variants were dropped as duplicate OCI runtime config.
        oci-image = pkgs.dockerTools.buildLayeredImage {
          name = "dockworker-api";
          tag = "${version}-${gitRevision}";

          contents = [
            dockworker-api-static
            pkgs.cacert  # SSL certificates
          ];

          config = {
            Entrypoint = [ "${dockworker-api-static}/bin/dockworker-api" ];
            Env = [
              "PORT=8080"
              "RUST_LOG=info"
              "SSL_CERT_FILE=${pkgs.cacert}/etc/ssl/certs/ca-bundle.crt"
            ];
            ExposedPorts = {
              "8080/tcp" = {};
            };
            Labels = {
              "org.opencontainers.image.title" = "dockworker-api";
              "org.opencontainers.image.version" = version;
              "org.opencontainers.image.revision" = gitRevision;
              "org.opencontainers.image.source" = "https://github.com/stevedores-org/dockworker.ai";
              "org.opencontainers.image.licenses" = "MIT";
              "ai.stevedores.app" = "dockworker-api";
              "ai.stevedores.runtime" = "rust";
            };
            User = "65532:65532";  # nonroot
          };

          # Layer optimization
          maxLayers = 10;
        };

      in {
        # Packages
        packages = {
          default = dockworker;
          inherit dockworker dockworker-api dockworker-cli;
          inherit dockworker-api-static;
          inherit oci-image;

          # Convenience aliases
          api = dockworker-api;
          cli = dockworker-cli;
          image = oci-image;
        };

        # Checks (CI)
        checks = {
          inherit dockworker;

          # Clippy lints
          clippy = craneLib.cargoClippy (commonArgs // {
            inherit cargoArtifacts;
            cargoClippyExtraArgs = "--all-targets -- --deny warnings";
          });

          # Format check
          fmt = craneLib.cargoFmt {
            src = craneLib.cleanCargoSource ./.;
          };

          # Doc tests
          doc = craneLib.cargoDoc (commonArgs // {
            inherit cargoArtifacts;
          });
        };

        # Development shell
        devShells.default = craneLib.devShell {
          checks = self.checks.${system};

          packages = with pkgs; [
            # Rust tools
            rustToolchain
            cargo-watch
            cargo-edit
            cargo-audit
            cargo-outdated
            sccache

            # Container tools
            skopeo
            dive

            # Nix tools
            nil  # Nix LSP
            nixpkgs-fmt

            # Attic CLI
            attic.packages.${system}.attic-client
          ];

          shellHook = ''
            export RUSTC_WRAPPER=sccache
            echo "dockworker.ai development shell"
            echo ""
            echo "Commands:"
            echo "  cargo build          - Build all crates"
            echo "  cargo run -p dockworker-api  - Run API server"
            echo "  cargo run -p dockworker-cli  - Run CLI"
            echo "  nix build .#oci-image        - Build legacy OCI image (hybrid uses APKO)"
            echo ""
            echo "Attic cache:"
            echo "  attic login <server> --set-default"
            echo "  attic push dockworker ./result"
            echo ""
          '';
        };

        # Apps (runnable)
        apps = {
          default = flake-utils.lib.mkApp {
            drv = dockworker-cli;
            name = "dockworker";
          };
          api = flake-utils.lib.mkApp {
            drv = dockworker-api;
            name = "dockworker-api";
          };
        };
      }
    ) // {
      # Overlays for other flakes to use
      overlays.default = final: prev: {
        dockworker = self.packages.${final.system}.default;
        dockworker-api = self.packages.${final.system}.dockworker-api;
        dockworker-cli = self.packages.${final.system}.dockworker-cli;
      };
    };
}
