//! dockworker.toml configuration parser
//!
//! Parses the declarative OCI configuration format used by dockworker.ai
//! for building and deploying containerized AI agents.

use serde::{Deserialize, Deserializer, Serialize};
use std::collections::HashMap;
use std::path::Path;

use crate::error::{Error, Result};
use crate::EngineKind;

/// Root configuration from dockworker.toml
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DockworkerConfig {
    /// v2 manifest id (fleet repos)
    #[serde(default)]
    pub id: Option<String>,

    /// Default build engine for all targets
    #[serde(default)]
    pub engine: Option<EngineKind>,

    #[serde(default)]
    pub defaults: DefaultsConfig,

    #[serde(default)]
    pub provenance: ProvenanceConfig,

    #[serde(default)]
    pub warden: WardenConfig,

    /// v2 multi-target definitions
    #[serde(default)]
    pub targets: Vec<TargetConfig>,

    /// Package metadata (legacy single-target format)
    #[serde(default)]
    pub package: PackageConfig,

    /// OCI image configuration
    #[serde(default)]
    pub oci: OciConfig,

    /// Build configuration
    #[serde(default)]
    pub build: BuildConfig,

    /// Registry configuration
    #[serde(default)]
    pub registry: RegistryConfig,

    /// Deployment configuration
    #[serde(default)]
    pub deploy: DeployConfig,

    /// Environment-specific overrides
    #[serde(default)]
    pub environments: HashMap<String, EnvironmentConfig>,
}

/// Package metadata
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct PackageConfig {
    /// Package name
    #[serde(default)]
    pub name: String,

    /// Semantic version
    #[serde(default = "default_version")]
    pub version: String,

    /// Description
    #[serde(default)]
    pub description: String,

    /// Runtime type (uv, bun, cargo, node, etc.)
    #[serde(default = "default_runtime")]
    pub runtime: String,
}

fn default_version() -> String {
    "0.1.0".to_string()
}

fn default_runtime() -> String {
    "cargo".to_string()
}

/// OCI image configuration
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct OciConfig {
    /// OCI spec version
    #[serde(default = "default_oci_spec")]
    pub spec: String,

    /// Builder type (nix, docker, podman)
    #[serde(default = "default_builder")]
    pub builder: String,

    /// Base image
    #[serde(default)]
    pub base: Option<String>,

    /// Image metadata
    #[serde(default)]
    pub image: OciImageMeta,

    /// Container runtime config
    #[serde(default)]
    pub config: OciRuntimeConfig,

    /// Image layers
    #[serde(default)]
    pub layers: OciLayers,

    /// Health check configuration
    #[serde(default)]
    pub healthcheck: Option<HealthCheck>,

    /// Security settings
    #[serde(default)]
    pub security: SecurityConfig,

    /// SBOM configuration
    #[serde(default)]
    pub sbom: SbomConfig,

    /// Image signing configuration
    #[serde(default)]
    pub signing: SigningConfig,

    /// GPU configuration
    #[serde(default)]
    pub gpu: GpuConfig,
}

fn default_oci_spec() -> String {
    "1.0".to_string()
}

fn default_builder() -> String {
    "nix".to_string()
}

/// OCI image metadata
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct OciImageMeta {
    /// Authors
    #[serde(default)]
    pub authors: Vec<String>,

    /// Source URL
    #[serde(default)]
    pub url: Option<String>,

    /// License
    #[serde(default)]
    pub licenses: Option<String>,

    /// Custom labels
    #[serde(default)]
    pub labels: HashMap<String, String>,
}

/// OCI container runtime configuration
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct OciRuntimeConfig {
    /// User to run as (e.g., "nonroot:nonroot")
    #[serde(default)]
    pub user: Option<String>,

    /// Working directory
    #[serde(default)]
    pub workdir: Option<String>,

    /// Entrypoint command
    #[serde(default)]
    pub entrypoint: Vec<String>,

    /// Default command arguments
    #[serde(default)]
    pub cmd: Vec<String>,

    /// Exposed ports (e.g., "8080/tcp")
    #[serde(default)]
    pub expose: Vec<String>,

    /// Environment variables
    #[serde(default)]
    pub env: HashMap<String, String>,

    /// Volume mounts
    #[serde(default)]
    pub volumes: Vec<String>,
}

/// OCI layers wrapper
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct OciLayers {
    /// List of layers
    #[serde(default)]
    pub layer: Vec<OciLayer>,
}

/// OCI layer configuration
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OciLayer {
    /// Layer name
    pub name: String,

    /// Paths to include in this layer
    #[serde(default)]
    pub paths: Vec<String>,

    /// Whether this layer can be cached
    #[serde(default = "default_true")]
    pub cache: bool,

    /// Files that invalidate the cache when changed
    #[serde(default)]
    pub invalidate_on: Vec<String>,
}

fn default_true() -> bool {
    true
}

/// Health check configuration
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HealthCheck {
    /// Test command
    pub test: Vec<String>,

    /// Check interval
    #[serde(default = "default_interval")]
    pub interval: String,

    /// Timeout per check
    #[serde(default = "default_timeout")]
    pub timeout: String,

    /// Number of retries
    #[serde(default = "default_retries")]
    pub retries: u32,

    /// Start period grace time
    #[serde(default)]
    pub start_period: Option<String>,
}

fn default_interval() -> String {
    "30s".to_string()
}

fn default_timeout() -> String {
    "5s".to_string()
}

fn default_retries() -> u32 {
    3
}

/// Security configuration
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct SecurityConfig {
    /// UID to run as
    #[serde(default)]
    pub user: Option<u32>,

    /// Read-only root filesystem
    #[serde(default)]
    pub read_only_rootfs: bool,

    /// Prevent privilege escalation
    #[serde(default)]
    pub no_new_privileges: bool,

    /// Capabilities to drop
    #[serde(default)]
    pub drop_capabilities: Vec<String>,

    /// Seccomp profile
    #[serde(default)]
    pub seccomp_profile: Option<String>,
}

/// SBOM (Software Bill of Materials) configuration
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct SbomConfig {
    /// Enable SBOM generation
    #[serde(default)]
    pub enabled: bool,

    /// SBOM format (spdx-json, cyclonedx-json)
    #[serde(default = "default_sbom_format")]
    pub format: String,
}

fn default_sbom_format() -> String {
    "spdx-json".to_string()
}

/// Image signing configuration
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct SigningConfig {
    /// Enable signing
    #[serde(default)]
    pub enabled: bool,

    /// Signing provider (sigstore, cosign)
    #[serde(default = "default_signing_provider")]
    pub provider: String,

    /// Use keyless signing (OIDC)
    #[serde(default)]
    pub keyless: bool,
}

fn default_signing_provider() -> String {
    "sigstore".to_string()
}

/// GPU configuration for NVIDIA CUDA support
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct GpuConfig {
    /// GPU support required (false = optional)
    #[serde(default)]
    pub required: bool,

    /// GPU vendor (currently only Nvidia supported)
    #[serde(default = "default_gpu_vendor")]
    pub vendor: String,

    /// CUDA version (e.g., "12.4")
    #[serde(default = "default_cuda_version")]
    pub cuda_version: String,

    /// CUDA runtime variant: "base", "runtime", or "devel"
    #[serde(default = "default_gpu_runtime")]
    pub runtime: String,

    /// Number of GPUs required
    #[serde(default = "default_gpu_count")]
    pub count: u32,

    /// Minimum VRAM in GB (optional)
    #[serde(default)]
    pub min_vram_gb: Option<u32>,
}

fn default_gpu_vendor() -> String {
    "nvidia".to_string()
}

fn default_cuda_version() -> String {
    "12.4".to_string()
}

fn default_gpu_runtime() -> String {
    "runtime".to_string()
}

fn default_gpu_count() -> u32 {
    1
}

impl GpuConfig {
    /// Generate NVIDIA CUDA base image URL
    pub fn base_image(&self) -> String {
        // Format: nvcr.io/nvidia/cuda:12.4.1-runtime-ubuntu22.04
        let cuda_patch = if self.cuda_version.starts_with("12.4") {
            "12.4.1"
        } else {
            &self.cuda_version
        };

        format!(
            "nvcr.io/nvidia/cuda:{}-{}-ubuntu22.04",
            cuda_patch, self.runtime
        )
    }

    /// Get Kubernetes GPU resource key
    pub fn k8s_resource_key(&self) -> &str {
        "nvidia.com/gpu"
    }

    /// Check if GPU is actually configured (not just defaults)
    pub fn is_enabled(&self) -> bool {
        self.required || self.count > 0
    }
}

/// Build configuration
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct BuildConfig {
    /// Runtime for building
    #[serde(default)]
    pub runtime: Option<String>,

    /// Install command
    #[serde(default)]
    pub install: Option<String>,

    /// Build command
    #[serde(default)]
    pub build: Option<String>,

    /// Test command
    #[serde(default)]
    pub test: Option<String>,

    /// Output configuration
    #[serde(default)]
    pub output: BuildOutput,
}

/// Build output configuration
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct BuildOutput {
    /// Paths to include in output
    #[serde(default)]
    pub include: Vec<String>,

    /// Paths to exclude from output
    #[serde(default)]
    pub exclude: Vec<String>,
}

/// Registry configuration
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct RegistryConfig {
    /// Primary registry URL
    #[serde(default)]
    pub url: Option<String>,

    /// Tag pattern (supports {{version}}, {{git_sha_short}}, etc.)
    #[serde(default)]
    pub tag_pattern: Option<String>,

    /// Additional tags
    #[serde(default)]
    pub tags: Vec<String>,

    /// Mirror registries
    #[serde(default)]
    pub mirrors: Vec<RegistryMirror>,
}

/// Registry mirror configuration
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RegistryMirror {
    /// Mirror name
    pub name: String,

    /// Mirror URL
    pub url: String,
}

/// Deployment configuration
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct DeployConfig {
    /// Deployment targets (cloud-run, kubernetes, knative)
    #[serde(default)]
    pub targets: Vec<String>,

    /// Kubernetes namespace
    #[serde(default)]
    pub namespace: Option<String>,

    /// Number of replicas
    #[serde(default)]
    pub replicas: Option<u32>,
}

/// Environment-specific overrides
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct EnvironmentConfig {
    /// Override replicas
    #[serde(default)]
    pub replicas: Option<u32>,

    /// Override namespace
    #[serde(default)]
    pub namespace: Option<String>,

    /// Additional environment variables
    #[serde(default)]
    pub env: HashMap<String, String>,
}

/// Fleet-wide defaults
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct DefaultsConfig {
    #[serde(default)]
    pub registry: Option<String>,
}

/// Provenance attestation settings
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct ProvenanceConfig {
    #[serde(default)]
    pub slsa: bool,
    #[serde(default)]
    pub sbom: bool,
}

/// Warden security scan gate
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct WardenConfig {
    #[serde(default)]
    pub scan: bool,
    #[serde(default)]
    pub fail_on: Option<String>,
}

/// v2 build target (`[[targets]]`)
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TargetConfig {
    pub name: String,
    pub image: String,
    #[serde(default)]
    pub context: Option<String>,
    #[serde(default)]
    pub runtime: Option<String>,
    #[serde(default)]
    pub engine: Option<EngineKind>,
    /// Legacy fleet field: nix flake output attr
    #[serde(default)]
    pub nix_output: Option<String>,
    #[serde(default)]
    pub nix: TargetNixConfig,
    #[serde(default)]
    pub apko: TargetApkoConfig,
    #[serde(default)]
    pub oci: TargetOciConfig,
    #[serde(default)]
    pub deploy: TargetDeployConfig,
}

/// Staged file mapping for Nix/APKO hybrid pipelines.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ArtifactRef {
    pub source: String,
    pub destination: String,
}

#[derive(Deserialize)]
#[serde(untagged)]
enum ArtifactInput {
    Simple(String),
    Mapped { source: String, destination: String },
}

fn deserialize_artifact_refs<'de, D>(
    deserializer: D,
) -> std::result::Result<Vec<ArtifactRef>, D::Error>
where
    D: Deserializer<'de>,
{
    let inputs: Vec<ArtifactInput> = Vec::deserialize(deserializer)?;
    Ok(inputs
        .into_iter()
        .map(|input| match input {
            ArtifactInput::Simple(source) => ArtifactRef {
                destination: default_artifact_destination(&source),
                source,
            },
            ArtifactInput::Mapped {
                source,
                destination,
            } => ArtifactRef {
                source,
                destination,
            },
        })
        .collect())
}

fn default_artifact_destination(source: &str) -> String {
    if let Some(name) = source.rsplit('/').next() {
        if source.starts_with("bin/") || !source.contains('/') {
            return format!("/usr/bin/{name}");
        }
    }
    format!("/{source}")
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct TargetNixConfig {
    #[serde(default)]
    pub flake: Option<String>,
    #[serde(default)]
    pub output: Option<String>,
    #[serde(default, deserialize_with = "deserialize_artifact_refs")]
    pub artifacts: Vec<ArtifactRef>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct TargetApkoConfig {
    #[serde(default)]
    pub config: Option<String>,
    /// Deprecated: APKO uses package repos, not OCI base images.
    #[serde(default)]
    pub base: Option<String>,
    #[serde(default)]
    pub repositories: Vec<String>,
    #[serde(default)]
    pub packages: Vec<String>,
    #[serde(default)]
    pub archs: Vec<String>,
    #[serde(default, deserialize_with = "deserialize_artifact_refs")]
    pub artifacts: Vec<ArtifactRef>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct TargetOciConfig {
    #[serde(default)]
    pub entrypoint: Vec<String>,
    #[serde(default)]
    pub user: Option<String>,
    #[serde(default, alias = "exposed_ports")]
    pub expose: Vec<String>,
    #[serde(default)]
    pub gpu: GpuConfig,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct TargetDeployConfig {
    #[serde(default)]
    pub targets: Vec<String>,
    #[serde(default)]
    pub namespace: Option<String>,
}

impl DockworkerConfig {
    /// Load configuration from a TOML file
    pub fn from_file(path: impl AsRef<Path>) -> crate::Result<Self> {
        let content = std::fs::read_to_string(path)?;
        Self::from_toml(&content)
    }

    /// Parse configuration from a TOML string
    pub fn from_toml(content: &str) -> crate::Result<Self> {
        let mut config: DockworkerConfig = toml::from_str(content)?;
        config.normalize()?;
        Ok(config)
    }

    /// Normalize legacy single-target manifests into v2 target entries.
    pub fn normalize(&mut self) -> Result<()> {
        if self.id.is_none() && !self.package.name.is_empty() {
            self.id = Some(self.package.name.clone());
        }
        if self.package.name.is_empty() {
            if let Some(id) = &self.id {
                self.package.name.clone_from(id);
            } else if let Some(target) = self.targets.first() {
                self.package.name.clone_from(&target.name);
                self.id = Some(target.name.clone());
            }
        }

        if self.targets.is_empty() {
            if self.package.name.is_empty() {
                return Err(Error::Validation(
                    "dockworker.toml must define [package].name, id, or [[targets]]".to_string(),
                ));
            }

            self.targets.push(TargetConfig {
                name: self.package.name.clone(),
                image: self.package.name.clone(),
                context: Some(".".to_string()),
                runtime: Some(self.package.runtime.clone()),
                engine: builder_to_engine(&self.oci.builder),
                nix_output: None,
                nix: TargetNixConfig {
                    output: Some("image".to_string()),
                    ..Default::default()
                },
                apko: TargetApkoConfig {
                    base: self.oci.base.clone(),
                    ..Default::default()
                },
                oci: TargetOciConfig {
                    entrypoint: self.oci.config.entrypoint.clone(),
                    user: self.oci.config.user.clone(),
                    expose: self.oci.config.expose.clone(),
                    gpu: self.oci.gpu.clone(),
                },
                deploy: TargetDeployConfig {
                    targets: self.deploy.targets.clone(),
                    namespace: self.deploy.namespace.clone(),
                },
            });
        }

        Ok(())
    }

    /// Resolved manifest id
    pub fn manifest_id(&self) -> &str {
        self.id
            .as_deref()
            .filter(|id| !id.is_empty())
            .unwrap_or(&self.package.name)
    }

    /// Find and load dockworker.toml from current or parent directories
    pub fn discover() -> crate::Result<Option<Self>> {
        let mut current = std::env::current_dir()?;

        loop {
            let config_path = current.join("dockworker.toml");
            if config_path.exists() {
                return Ok(Some(Self::from_file(config_path)?));
            }

            if !current.pop() {
                break;
            }
        }

        Ok(None)
    }

    /// Get effective configuration for an environment
    pub fn for_environment(&self, env: &str) -> Self {
        let mut config = self.clone();

        if let Some(env_config) = self.environments.get(env) {
            if let Some(replicas) = env_config.replicas {
                config.deploy.replicas = Some(replicas);
            }
            if let Some(ref namespace) = env_config.namespace {
                config.deploy.namespace = Some(namespace.clone());
            }
            for (k, v) in &env_config.env {
                config.oci.config.env.insert(k.clone(), v.clone());
            }
        }

        config
    }

    /// Generate OCI image tag based on pattern
    pub fn generate_tag(&self, git_sha: Option<&str>) -> String {
        let pattern = self
            .registry
            .tag_pattern
            .as_deref()
            .unwrap_or("{{version}}");

        let mut tag = pattern.replace("{{version}}", &self.package.version);

        if let Some(sha) = git_sha {
            let short = if sha.len() > 7 { &sha[..7] } else { sha };
            tag = tag.replace("{{git_sha_short}}", short);
            tag = tag.replace("{{git_sha}}", sha);
        }

        tag
    }
}

fn builder_to_engine(builder: &str) -> Option<EngineKind> {
    match builder {
        "nix" => Some(EngineKind::Nix),
        "apko" => Some(EngineKind::Apko),
        "hybrid" => Some(EngineKind::Hybrid),
        "auto" => Some(EngineKind::Auto),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_minimal_config() {
        let toml = r#"
            [package]
            name = "test-agent"
        "#;

        let config = DockworkerConfig::from_toml(toml).unwrap();
        assert_eq!(config.package.name, "test-agent");
        assert_eq!(config.package.runtime, "cargo");
    }

    #[test]
    fn test_parse_full_config() {
        let toml = r#"
            [package]
            name = "dockworker-api"
            version = "1.0.0"
            description = "Dockworker API service"
            runtime = "cargo"

            [oci]
            spec = "1.0"
            builder = "nix"
            base = "cgr.dev/chainguard/static:latest"

            [oci.config]
            user = "nonroot:nonroot"
            workdir = "/app"
            entrypoint = ["/app/dockworker-api"]
            expose = ["8080/tcp"]

            [oci.config.env]
            PORT = "8080"
            RUST_LOG = "info"

            [oci.healthcheck]
            test = ["CMD", "curl", "-f", "http://localhost:8080/healthz"]
            interval = "30s"
            timeout = "5s"
            retries = 3

            [oci.security]
            user = 65532
            read_only_rootfs = true
            no_new_privileges = true
            drop_capabilities = ["ALL"]

            [registry]
            url = "ghcr.io/stevedores-org/dockworker"
            tag_pattern = "{{version}}-{{git_sha_short}}"
            tags = ["latest"]

            [deploy]
            targets = ["kubernetes"]
            namespace = "dockworker"
            replicas = 2

            [environments.dev]
            replicas = 1
            namespace = "dockworker-dev"

            [environments.production]
            replicas = 3
        "#;

        let config = DockworkerConfig::from_toml(toml).unwrap();
        assert_eq!(config.package.name, "dockworker-api");
        assert_eq!(config.oci.builder, "nix");
        assert_eq!(config.oci.security.user, Some(65532));
        assert_eq!(config.deploy.replicas, Some(2));

        let prod = config.for_environment("production");
        assert_eq!(prod.deploy.replicas, Some(3));
    }

    #[test]
    fn test_generate_tag() {
        let toml = r#"
            [package]
            name = "test"
            version = "1.2.3"

            [registry]
            tag_pattern = "v{{version}}-{{git_sha_short}}"
        "#;

        let config = DockworkerConfig::from_toml(toml).unwrap();
        let tag = config.generate_tag(Some("abc123def456"));
        assert_eq!(tag, "v1.2.3-abc123d");
    }

    #[test]
    fn test_gpu_config_defaults() {
        let toml = r#"
            [package]
            name = "test"

            [oci.gpu]
            required = true
        "#;

        let config = DockworkerConfig::from_toml(toml).unwrap();
        assert!(config.oci.gpu.required);
        assert_eq!(config.oci.gpu.vendor, "nvidia");
        assert_eq!(config.oci.gpu.cuda_version, "12.4");
        assert_eq!(config.oci.gpu.runtime, "runtime");
        assert_eq!(config.oci.gpu.count, 1);
    }

    #[test]
    fn test_gpu_base_image() {
        let gpu = GpuConfig {
            required: true,
            vendor: "nvidia".to_string(),
            cuda_version: "12.4".to_string(),
            runtime: "runtime".to_string(),
            count: 1,
            min_vram_gb: None,
        };

        assert_eq!(
            gpu.base_image(),
            "nvcr.io/nvidia/cuda:12.4.1-runtime-ubuntu22.04"
        );
        assert_eq!(gpu.k8s_resource_key(), "nvidia.com/gpu");
    }

    #[test]
    fn test_gpu_base_image_devel() {
        let gpu = GpuConfig {
            required: true,
            vendor: "nvidia".to_string(),
            cuda_version: "12.4".to_string(),
            runtime: "devel".to_string(),
            count: 1,
            min_vram_gb: Some(16),
        };

        assert_eq!(
            gpu.base_image(),
            "nvcr.io/nvidia/cuda:12.4.1-devel-ubuntu22.04"
        );
        assert!(gpu.is_enabled());
    }

    #[test]
    fn test_gpu_config_roundtrip() {
        let toml = r#"
            [package]
            name = "gpu-model"

            [oci.gpu]
            required = true
            vendor = "nvidia"
            cuda_version = "12.4"
            runtime = "runtime"
            count = 2
            min_vram_gb = 8
        "#;

        let config = DockworkerConfig::from_toml(toml).unwrap();
        assert_eq!(config.oci.gpu.count, 2);
        assert_eq!(config.oci.gpu.min_vram_gb, Some(8));

        // Roundtrip
        let serialized = toml::to_string_pretty(&config).unwrap();
        let config2 = DockworkerConfig::from_toml(&serialized).unwrap();
        assert_eq!(config2.oci.gpu.count, 2);
        assert_eq!(config2.oci.gpu.min_vram_gb, Some(8));
    }

    #[test]
    fn test_parse_v2_hybrid_schema_fields() {
        let toml = r#"
            id = "dockworker-api"
            engine = "hybrid"

            [[targets]]
            name = "dockworker-api"
            image = "dockworker-api"
            engine = "hybrid"

              [targets.nix]
              output = "dockworker-api"
              artifacts = [
                { source = "bin/dockworker-api", destination = "/usr/bin/dockworker-api" },
              ]

              [targets.apko]
              repositories = ["https://packages.wolfi.dev/os"]
              packages = ["ca-certificates-bundle"]

              [targets.oci]
              expose = ["8080/tcp"]
        "#;

        let config = DockworkerConfig::from_toml(toml).unwrap();
        let target = &config.targets[0];
        assert_eq!(target.oci.expose, vec!["8080/tcp"]);
        assert_eq!(target.apko.packages, vec!["ca-certificates-bundle"]);
        assert_eq!(
            target.nix.artifacts[0].destination,
            "/usr/bin/dockworker-api"
        );
    }

    #[test]
    fn test_parse_v2_legacy_artifact_strings_and_exposed_ports_alias() {
        let toml = r#"
            [[targets]]
            name = "legacy"
            image = "legacy"

              [targets.nix]
              artifacts = ["bin/legacy"]

              [targets.oci]
              exposed_ports = ["9090/tcp"]
        "#;

        let config = DockworkerConfig::from_toml(toml).unwrap();
        let target = &config.targets[0];
        assert_eq!(target.nix.artifacts[0].source, "bin/legacy");
        assert_eq!(target.nix.artifacts[0].destination, "/usr/bin/legacy");
        assert_eq!(target.oci.expose, vec!["9090/tcp"]);
    }

    #[test]
    fn test_parse_v2_fleet_manifest() {
        let toml = r#"
            id = "ciso-agent"
            engine = "nix"

            [[targets]]
            name = "ciso-agent"
            context = "."
            image = "ciso-agent"
            runtime = "rust"
            nix_output = "image"
        "#;

        let config = DockworkerConfig::from_toml(toml).unwrap();
        assert_eq!(config.manifest_id(), "ciso-agent");
        assert_eq!(config.targets.len(), 1);
        assert_eq!(config.targets[0].nix_output.as_deref(), Some("image"));
    }

    #[test]
    fn test_parse_layers() {
        let toml = r#"
            [package]
            name = "test"

            [oci.layers]
            [[oci.layers.layer]]
            name = "nginx-config"
            paths = ["/etc/nginx/conf.d/default.conf"]
            cache = true
        "#;

        let config = DockworkerConfig::from_toml(toml).unwrap();
        assert_eq!(config.oci.layers.layer.len(), 1);
        assert_eq!(config.oci.layers.layer[0].name, "nginx-config");
    }
}
