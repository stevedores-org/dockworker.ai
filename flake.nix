{
  description = "dockworker.ai — Nix OCI images (frontend + backend)";

  inputs = {
    flake-utils.url = "github:numtide/flake-utils";
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    pyproject-nix = {
      url = "github:nix-community/pyproject.nix";
      inputs.nixpkgs.follows = "nixpkgs";
    };
  };

  # nixConfig: the stevedores-org substituter (nix-cache.stevedores.org)
  # is intentionally NOT wired here until the real public key is published.
  # Until then, builds run against the default Nix store + Cachix
  # `stevedores-org` cache wired in CI via cachix-action.

  outputs = { self, nixpkgs, flake-utils, pyproject-nix }:
    flake-utils.lib.eachDefaultSystem (system:
      let
        pkgs = import nixpkgs { inherit system; };

        # Labels stamped on every image; CI exports the env vars before
        # `nix build` so the originating PR/commit and Librarian verdict
        # land in the manifest without rebuilding the derivation graph.
        # The four agent-build/* keys are enforced by Kyverno per
        # stevedores-org/infra-code#38.
        envOr = name: default:
          let v = builtins.getEnv name;
          in if v != "" then v else default;
        agentBuildLabels = {
          "agent-build/librarian-verdict" = envOr "LIBRARIAN_VERDICT" "unset";
          "agent-build/commit-sha"        = envOr "COMMIT_SHA"        "unset";
          "agent-build/source-pr"         = envOr "SOURCE_PR"         "unset";
          "agent-build/image-builder"     = "dockworker.ai";
        };

        # Frontend: bun-built static assets passed in via DIST_PATH and
        # served by nginx.
        nginxTemplate = pkgs.writeText "default.conf.template" (builtins.readFile ./nginx.conf);
        nginxMainConf = pkgs.writeText "nginx.conf" ''
          worker_processes auto;
          error_log /dev/stderr warn;
          pid /tmp/nginx.pid;
          events { worker_connections 1024; }
          http {
            include /etc/nginx/mime.types;
            default_type application/octet-stream;
            access_log /dev/stdout;
            sendfile on;
            keepalive_timeout 65;
            include /tmp/nginx/conf.d/*.conf;
          }
        '';
        distPath =
          let p = builtins.getEnv "DIST_PATH";
          in if p != "" then builtins.path { path = p; name = "dist"; } else ./dist;

        frontendImage = pkgs.dockerTools.streamLayeredImage {
          name = "dockworker-ai-frontend";
          tag = "latest";
          contents = [
            pkgs.nginx
            pkgs.bash
            pkgs.coreutils
            pkgs.envsubst
            (pkgs.runCommand "etc-passwd" { } ''
              mkdir -p $out/etc
              cat > $out/etc/passwd <<'EOF'
root:x:0:0:root:/root:/bin/sh
nginx:x:101:101:nginx:/var/cache/nginx:/sbin/nologin
nobody:x:65534:65534:nobody:/nonexistent:/sbin/nologin
EOF
              cat > $out/etc/group <<'EOF'
root:x:0:
nginx:x:101:
nobody:x:65534:
nogroup:x:65534:
EOF
            '')
            (pkgs.runCommand "static-assets" { } ''
              mkdir -p $out/usr/share/nginx/html
              cp -r ${distPath}/* $out/usr/share/nginx/html/
            '')
            (pkgs.runCommand "nginx-templates" { } ''
              mkdir -p $out/etc/nginx/templates $out/etc/nginx/conf.d $out/var/log/nginx
              cp ${nginxTemplate} $out/etc/nginx/templates/default.conf.template
              cp ${nginxMainConf} $out/etc/nginx/nginx.conf
              ln -sf ${pkgs.nginx}/conf/mime.types $out/etc/nginx/mime.types
            '')
          ];
          config = {
            Cmd = [
              "/bin/sh"
              "-c"
              "mkdir -p /tmp/nginx/conf.d /tmp/nginx_client_body /tmp/nginx_proxy /tmp/nginx_fastcgi /tmp/nginx_uwsgi /tmp/nginx_scgi && envsubst '$PORT' < /etc/nginx/templates/default.conf.template > /tmp/nginx/conf.d/default.conf && nginx -c /etc/nginx/nginx.conf -g 'daemon off;'"
            ];
            Env = [ "PORT=8080" ];
            ExposedPorts = { "8080/tcp" = { }; };
            Labels = agentBuildLabels;
          };
        };

        # Backend: Python FastAPI resolved via pyproject-nix from
        # backend/pyproject.toml. pyproject-nix only resolves what's
        # available in nixpkgs; if a dep (mcp, google-cloud-run) trips the
        # build, add a Nix-vendored `uv pip install --target` step inside
        # a fixed-output derivation as authorised by issue #6's "Notes".
        # Do NOT reintroduce a Dockerfile.
        backendProject = pyproject-nix.lib.project.loadPyproject {
          projectRoot = ./backend;
        };
        python = pkgs.python311;
        backendPythonEnv = python.withPackages (ps:
          backendProject.renderers.withPackages { inherit python; } ps
        );

        backendImage = pkgs.dockerTools.streamLayeredImage {
          name = "dockworker-ai-backend";
          tag = "latest";
          contents = [
            backendPythonEnv
            pkgs.bash
            pkgs.coreutils
            (pkgs.runCommand "backend-src" { } ''
              mkdir -p $out/app
              cp -r ${./backend}/* $out/app/
            '')
          ];
          config = {
            WorkingDir = "/app";
            Cmd = [
              "${backendPythonEnv}/bin/uvicorn"
              "main:app"
              "--host" "0.0.0.0"
              "--port" "8080"
            ];
            Env = [
              "PYTHONUNBUFFERED=1"
              "PORT=8080"
            ];
            ExposedPorts = { "8080/tcp" = { }; };
            Labels = agentBuildLabels;
          };
        };

      in
      {
        # `dockerImage` is the canonical output mandated by issue #6.
        # The frontend is the primary container; `backend` is the Python
        # FastAPI image (legacy, in flight to rust-backend/).
        packages.dockerImage = frontendImage;
        packages.frontend    = frontendImage;
        packages.backend     = backendImage;

        # Back-compat alias for the existing `nix build .#oci` callers.
        packages.oci = frontendImage;

        packages.default = frontendImage;

        devShells.default = pkgs.mkShell {
          buildInputs = with pkgs; [ bun python311 uv skopeo ];
        };
      }
    );
}
