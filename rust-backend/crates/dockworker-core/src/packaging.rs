//! Helpers for UI/API packaging flows (synthetic manifests from wizard input).

use std::path::Path;

use crate::config::{
    ArtifactRef, DockworkerConfig, TargetApkoConfig, TargetConfig, TargetDeployConfig,
    TargetNixConfig, TargetOciConfig,
};
use crate::engine::{EngineKind, EngineRouter};
use crate::error::Result;

/// Wizard / API input used to synthesize a v2 `dockworker.toml` plan.
#[derive(Debug, Clone)]
pub struct PackageSpec {
    pub agent_name: String,
    pub package_type: String,
    pub runtime: String,
    pub engine: Option<EngineKind>,
    /// Local build context directory (e.g. `.`).
    pub source: Option<String>,
    /// OCI annotation source — git URL, not filesystem path.
    pub repository_url: Option<String>,
    pub description: Option<String>,
}

impl PackageSpec {
    pub fn slug(&self) -> String {
        self.agent_name
            .to_lowercase()
            .replace(' ', "-")
            .chars()
            .filter(|c| c.is_ascii_alphanumeric() || *c == '-')
            .collect()
    }
}

impl DockworkerConfig {
    /// Build a v2 manifest from PackagingWizard / PackageModal fields.
    pub fn from_package_spec(spec: &PackageSpec) -> Self {
        let slug = spec.slug();
        let engine = spec
            .engine
            .or_else(|| default_engine_for_runtime(&spec.runtime));
        let context = spec.source.clone().unwrap_or_else(|| ".".to_string());
        let (nix_artifacts, apko_artifacts, packages) = runtime_artifacts(&spec.runtime, &slug);

        Self {
            id: Some(slug.clone()),
            engine,
            defaults: Default::default(),
            provenance: crate::config::ProvenanceConfig {
                slsa: true,
                sbom: true,
            },
            warden: crate::config::WardenConfig {
                scan: true,
                fail_on: Some("high".to_string()),
            },
            targets: vec![TargetConfig {
                name: slug.clone(),
                image: slug.clone(),
                context: Some(context),
                runtime: Some(spec.runtime.clone()),
                engine,
                nix_output: None,
                nix: TargetNixConfig {
                    output: Some(spec.slug()),
                    artifacts: nix_artifacts,
                    ..Default::default()
                },
                apko: TargetApkoConfig {
                    repositories: vec!["https://packages.wolfi.dev/os".to_string()],
                    packages,
                    archs: vec!["amd64".to_string(), "arm64".to_string()],
                    artifacts: apko_artifacts,
                    ..Default::default()
                },
                oci: TargetOciConfig {
                    entrypoint: vec![format!("/usr/bin/{}", spec.slug())],
                    user: Some("nonroot:nonroot".to_string()),
                    expose: vec!["8080/tcp".to_string()],
                    ..Default::default()
                },
                deploy: TargetDeployConfig {
                    targets: vec!["kubernetes".to_string()],
                    namespace: Some("dockworker".to_string()),
                },
            }],
            package: crate::config::PackageConfig {
                name: slug,
                version: "0.1.0".to_string(),
                description: spec
                    .description
                    .clone()
                    .filter(|d| !d.trim().is_empty())
                    .unwrap_or_else(|| format!("{} ({})", spec.agent_name, spec.package_type)),
                runtime: spec.runtime.clone(),
            },
            oci: Default::default(),
            build: Default::default(),
            registry: Default::default(),
            deploy: Default::default(),
            environments: Default::default(),
        }
    }
}

/// Resolve a build plan for API/UI packaging previews.
pub fn plan_from_spec(
    spec: &PackageSpec,
    config_path: &Path,
    git_sha: Option<&str>,
) -> Result<crate::engine::BuildPlan> {
    let config = DockworkerConfig::from_package_spec(spec);
    let router = EngineRouter::new(&config, config_path);
    router.plan(Some(&spec.slug()), git_sha)
}

fn default_engine_for_runtime(runtime: &str) -> Option<EngineKind> {
    match runtime {
        "cargo" => Some(EngineKind::Hybrid),
        "bun" => Some(EngineKind::Apko),
        "uv" => Some(EngineKind::Apko),
        _ => Some(EngineKind::Auto),
    }
}

fn runtime_artifacts(
    runtime: &str,
    slug: &str,
) -> (Vec<ArtifactRef>, Vec<ArtifactRef>, Vec<String>) {
    match runtime {
        "cargo" => (
            vec![ArtifactRef {
                source: format!("bin/{slug}"),
                destination: format!("/usr/bin/{slug}"),
            }],
            Vec::new(),
            vec!["ca-certificates-bundle".to_string()],
        ),
        "bun" => (
            Vec::new(),
            vec![
                ArtifactRef {
                    source: "dist/**".to_string(),
                    destination: "/usr/share/nginx/html/".to_string(),
                },
                ArtifactRef {
                    source: "nginx.conf".to_string(),
                    destination: "/etc/nginx/nginx.conf".to_string(),
                },
            ],
            vec!["ca-certificates-bundle".to_string(), "nginx".to_string()],
        ),
        "uv" => (
            Vec::new(),
            vec![ArtifactRef {
                source: "app/**".to_string(),
                destination: "/app/".to_string(),
            }],
            vec![
                "ca-certificates-bundle".to_string(),
                "python-3.12".to_string(),
            ],
        ),
        _ => (
            vec![ArtifactRef {
                source: format!("bin/{slug}"),
                destination: format!("/usr/bin/{slug}"),
            }],
            Vec::new(),
            vec!["ca-certificates-bundle".to_string()],
        ),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::Path;

    #[test]
    fn hybrid_plan_for_rust_runtime() {
        let spec = PackageSpec {
            agent_name: "Code Reviewer".to_string(),
            package_type: "agent".to_string(),
            runtime: "cargo".to_string(),
            engine: Some(EngineKind::Hybrid),
            source: None,
            repository_url: None,
            description: None,
        };

        let plan = plan_from_spec(&spec, Path::new("dockworker.toml"), Some("abc1234")).unwrap();
        assert_eq!(plan.engine, EngineKind::Hybrid);
        assert_eq!(plan.target_name, "code-reviewer");
    }

    #[test]
    fn apko_plan_for_bun_runtime() {
        let spec = PackageSpec {
            agent_name: "web-ui".to_string(),
            package_type: "agent".to_string(),
            runtime: "bun".to_string(),
            engine: Some(EngineKind::Apko),
            source: None,
            repository_url: None,
            description: None,
        };

        let plan = plan_from_spec(&spec, Path::new("dockworker.toml"), None).unwrap();
        assert_eq!(plan.engine, EngineKind::Apko);
        assert_eq!(plan.apko_artifacts[0].source, "dist/**");
    }

    #[test]
    fn custom_description_in_config() {
        let spec = PackageSpec {
            agent_name: "Code Reviewer".to_string(),
            package_type: "agent".to_string(),
            runtime: "cargo".to_string(),
            engine: Some(EngineKind::Hybrid),
            source: None,
            repository_url: None,
            description: Some("Reviews pull requests".to_string()),
        };

        let config = DockworkerConfig::from_package_spec(&spec);
        assert_eq!(config.package.description, "Reviews pull requests");
    }
}
