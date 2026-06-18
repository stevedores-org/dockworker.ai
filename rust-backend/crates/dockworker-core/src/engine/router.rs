//! Engine resolution and build-plan generation.

use std::path::{Path, PathBuf};

use crate::config::{DockworkerConfig, TargetConfig};
use crate::engine::plan::BuildPlan;
use crate::engine::EngineKind;
use crate::error::{Error, Result};

/// Routes `dockworker.toml` targets to a concrete build engine.
pub struct EngineRouter<'a> {
    config: &'a DockworkerConfig,
    config_dir: PathBuf,
}

impl<'a> EngineRouter<'a> {
    pub fn new(config: &'a DockworkerConfig, config_path: &Path) -> Self {
        let config_dir = config_path
            .parent()
            .map(Path::to_path_buf)
            .unwrap_or_else(|| PathBuf::from("."));
        let config_dir = canonicalize_existing(&config_dir).unwrap_or(config_dir);

        Self { config, config_dir }
    }

    pub fn list_targets(&self) -> Vec<&TargetConfig> {
        self.config.targets.iter().collect()
    }

    pub fn plan(&self, target_name: Option<&str>, git_sha: Option<&str>) -> Result<BuildPlan> {
        let target = self.select_target(target_name)?;
        let engine = self.resolve_engine(target)?;
        let tag = self.config.generate_tag(git_sha);
        let context = canonicalize_existing(&self.resolve_context(target))?;
        let staging_dir = context.join(".dockworker/staging");
        let generated_apko = context.join(".dockworker/generated/apko.yaml");
        let oci_tarball = context.join(".dockworker/oci.tar");

        let notes = Vec::new();

        let (nix_flake, nix_output, nix_artifacts) =
            if matches!(engine, EngineKind::Nix | EngineKind::Hybrid) {
                (
                    Some(canonicalize_existing(&self.resolve_nix_flake(target))?),
                    Some(self.resolve_nix_output(target)),
                    target.nix.artifacts.clone(),
                )
            } else {
                (None, None, Vec::new())
            };

        let (apko_config, apko_repositories, apko_packages, apko_archs, _) =
            if matches!(engine, EngineKind::Apko | EngineKind::Hybrid) {
                let repositories = if target.apko.repositories.is_empty() {
                    vec!["https://packages.wolfi.dev/os".to_string()]
                } else {
                    target.apko.repositories.clone()
                };
                let packages = if target.apko.packages.is_empty() {
                    // Pre-PR-#23 baseline included tzdata for timezone-aware code
                    // (any `localtime_r`, `chrono` formatting in a non-UTC tz, etc.).
                    // Keep both as the default so existing images don't lose tzdata.
                    vec!["ca-certificates-bundle".to_string(), "tzdata".to_string()]
                } else {
                    target.apko.packages.clone()
                };
                (
                    target
                        .apko
                        .config
                        .as_ref()
                        .map(|p| canonicalize_existing(&self.resolve_path(target, p)))
                        .transpose()?,
                    repositories,
                    packages,
                    if target.apko.archs.is_empty() {
                        vec!["amd64".to_string(), "arm64".to_string()]
                    } else {
                        target.apko.archs.clone()
                    },
                    target.apko.artifacts.clone(),
                )
            } else {
                (None, Vec::new(), Vec::new(), Vec::new(), Vec::new())
            };

        let entrypoint = if !target.oci.entrypoint.is_empty() {
            target.oci.entrypoint.clone()
        } else {
            self.config.oci.config.entrypoint.clone()
        };

        let cmd = self.config.oci.config.cmd.clone();
        let workdir = self.config.oci.config.workdir.clone();
        let env = self.config.oci.config.env.clone();
        let apko_artifacts = self.apko_artifacts(target);
        let image_ref = self.image_reference(target, &tag);
        let apko_base = if matches!(engine, EngineKind::Apko | EngineKind::Hybrid) {
            target
                .apko
                .base
                .clone()
                .or_else(|| self.config.oci.base.clone())
        } else {
            None
        };

        Ok(BuildPlan {
            target_name: target.name.clone(),
            engine,
            image: target.image.clone(),
            tag,
            context,
            staging_dir,
            generated_apko,
            oci_tarball,
            nix_flake,
            nix_output,
            nix_artifacts,
            apko_config,
            apko_base,
            apko_repositories,
            apko_packages,
            apko_archs,
            apko_artifacts,
            entrypoint,
            cmd,
            workdir,
            env,
            image_ref,
            notes,
        })
    }

    fn apko_artifacts(&self, target: &TargetConfig) -> Vec<crate::config::ArtifactRef> {
        if !target.apko.artifacts.is_empty() {
            return target.apko.artifacts.clone();
        }
        if !self.config.build.output.include.is_empty() {
            return self
                .config
                .build
                .output
                .include
                .iter()
                .map(|source| crate::config::ArtifactRef {
                    source: source.clone(),
                    destination: String::new(),
                })
                .collect();
        }
        // Note: deliberately no fallback to target.nix.artifacts — those are nix-build
        // outputs and don't necessarily exist under plan.context at apko-staging time.
        Vec::new()
    }

    fn image_reference(&self, target: &TargetConfig, tag: &str) -> String {
        if let Some(ref url) = self.config.registry.url {
            format!("{}/{}:{}", url.trim_end_matches('/'), target.image, tag)
        } else {
            format!("local/{}:{}", target.image, tag)
        }
    }

    fn select_target(&self, target_name: Option<&str>) -> Result<&TargetConfig> {
        match target_name {
            Some(name) => self
                .config
                .targets
                .iter()
                .find(|t| t.name == name)
                .ok_or_else(|| Error::NotFound(format!("target '{name}' not found"))),
            None => {
                if self.config.targets.len() == 1 {
                    Ok(&self.config.targets[0])
                } else if self.config.targets.is_empty() {
                    Err(Error::Validation(
                        "no targets defined in dockworker.toml".to_string(),
                    ))
                } else {
                    Err(Error::Validation(
                        "multiple targets defined; pass --target".to_string(),
                    ))
                }
            }
        }
    }

    fn resolve_engine(&self, target: &TargetConfig) -> Result<EngineKind> {
        let requested = target
            .engine
            .or(self.config.engine)
            .unwrap_or(EngineKind::Auto);

        if target.oci.gpu.is_enabled() {
            match requested {
                EngineKind::Auto | EngineKind::Nix => return Ok(EngineKind::Nix),
                other => {
                    return Err(Error::Validation(format!(
                        "engine={other} is incompatible with [oci.gpu]; use engine=\"nix\" \
                         (Wolfi GPU bases are not yet supported)"
                    )));
                }
            }
        }

        match requested {
            EngineKind::Auto => Ok(self.auto_engine(target)),
            other => Ok(other),
        }
    }

    fn auto_engine(&self, target: &TargetConfig) -> EngineKind {
        let has_nix = target.nix.output.is_some()
            || target.nix_output.is_some()
            || !target.nix.artifacts.is_empty()
            || self.config.oci.builder == "nix";

        let has_apko = target.apko.config.is_some()
            || !target.apko.packages.is_empty()
            || !target.apko.repositories.is_empty()
            || target.apko.base.is_some()
            || !target.apko.artifacts.is_empty()
            || !target.apko.archs.is_empty();

        match (has_nix, has_apko) {
            (true, true) => EngineKind::Hybrid,
            (true, false) => EngineKind::Nix,
            (false, true) => EngineKind::Apko,
            (false, false) => EngineKind::Nix,
        }
    }

    fn resolve_context(&self, target: &TargetConfig) -> PathBuf {
        let context = target.context.as_deref().unwrap_or(".");
        self.config_dir.join(context)
    }

    fn resolve_path(&self, target: &TargetConfig, path: &str) -> PathBuf {
        self.resolve_context(target).join(path)
    }

    fn resolve_nix_flake(&self, target: &TargetConfig) -> PathBuf {
        let flake = target.nix.flake.as_deref().unwrap_or("flake.nix");
        self.resolve_context(target).join(flake)
    }

    fn resolve_nix_output(&self, target: &TargetConfig) -> String {
        target
            .nix
            .output
            .clone()
            .or_else(|| target.nix_output.clone())
            .unwrap_or_else(|| "image".to_string())
    }
}

fn canonicalize_existing(path: &Path) -> Result<PathBuf> {
    if path.exists() {
        path.canonicalize().map_err(Error::Io)
    } else {
        let mut current = path;
        while let Some(parent) = current.parent() {
            if parent.exists() {
                let canon_parent = parent.canonicalize().map_err(Error::Io)?;
                let suffix = path.strip_prefix(parent).unwrap_or(path);
                return Ok(canon_parent.join(suffix));
            }
            current = parent;
        }
        std::env::current_dir().map_err(Error::Io).map(|cwd| {
            if path.is_absolute() {
                path.to_path_buf()
            } else {
                cwd.join(path)
            }
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::config::DockworkerConfig;

    #[test]
    fn resolves_hybrid_from_target_sections() {
        let toml = r#"
            id = "mom"
            engine = "auto"

            [[targets]]
            name = "mom"
            image = "mom"
            engine = "hybrid"

              [targets.nix]
              output = "mom-service"
              artifacts = [
                { source = "bin/mom", destination = "/usr/bin/mom" },
              ]

              [targets.apko]
              repositories = ["https://packages.wolfi.dev/os"]
              packages = ["ca-certificates-bundle"]
        "#;

        let config = DockworkerConfig::from_toml(toml).unwrap();
        let router = EngineRouter::new(&config, Path::new("dockworker.toml"));
        let plan = router.plan(Some("mom"), Some("abc123def456")).unwrap();

        assert_eq!(plan.engine, EngineKind::Hybrid);
        assert_eq!(plan.nix_output.as_deref(), Some("mom-service"));
        assert_eq!(plan.apko_packages, vec!["ca-certificates-bundle"]);
        assert_eq!(plan.nix_artifacts[0].destination, "/usr/bin/mom");
    }

    #[test]
    fn default_apko_packages_include_tzdata() {
        // Regression: tzdata was always shipped pre-PR; the router default must
        // include it so images that don't explicitly list packages still get it.
        let toml = r#"
            id = "web"
            engine = "auto"

            [[targets]]
            name = "web"
            image = "web"

              [targets.apko]
              artifacts = ["dist/**"]
        "#;

        let config = DockworkerConfig::from_toml(toml).unwrap();
        let router = EngineRouter::new(&config, Path::new("dockworker.toml"));
        let plan = router.plan(Some("web"), None).unwrap();

        assert!(
            plan.apko_packages.iter().any(|p| p == "tzdata"),
            "default apko_packages must include tzdata for timezone-aware code: {:?}",
            plan.apko_packages
        );
        assert!(plan
            .apko_packages
            .iter()
            .any(|p| p == "ca-certificates-bundle"));
    }

    #[test]
    fn legacy_builder_maps_to_nix() {
        let toml = r#"
            [package]
            name = "dockworker-api"

            [oci]
            builder = "nix"
        "#;

        let config = DockworkerConfig::from_toml(toml).unwrap();
        let router = EngineRouter::new(&config, Path::new("rust-backend/dockworker.toml"));
        let plan = router.plan(None, None).unwrap();

        assert_eq!(plan.engine, EngineKind::Nix);
        assert_eq!(plan.target_name, "dockworker-api");
    }

    #[test]
    fn auto_picks_apko_when_only_apko_sections_present() {
        let toml = r#"
            id = "web"
            engine = "auto"

            [[targets]]
            name = "web"
            image = "web"

              [targets.apko]
              packages = ["nginx", "ca-certificates-bundle"]
              artifacts = [
                { source = "dist/**", destination = "/usr/share/nginx/html/" },
              ]
        "#;

        let config = DockworkerConfig::from_toml(toml).unwrap();
        let router = EngineRouter::new(&config, Path::new("dockworker.toml"));
        let plan = router.plan(Some("web"), None).unwrap();

        assert_eq!(plan.engine, EngineKind::Apko);
        assert_eq!(plan.apko_artifacts[0].source, "dist/**");
    }
}
