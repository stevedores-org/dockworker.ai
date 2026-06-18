//! Dry-run build plan emitted by `dockworker plan`.

use std::path::PathBuf;

use serde::Serialize;

use super::EngineKind;
use crate::config::ArtifactRef;

/// Resolved build plan for a single target.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct BuildPlan {
    pub target_name: String,
    pub engine: EngineKind,
    pub image: String,
    pub tag: String,
    pub context: PathBuf,
    pub staging_dir: PathBuf,
    pub generated_apko: PathBuf,
    pub oci_tarball: PathBuf,
    pub nix_flake: Option<PathBuf>,
    pub nix_output: Option<String>,
    pub nix_artifacts: Vec<ArtifactRef>,
    pub apko_config: Option<PathBuf>,
    pub apko_base: Option<String>,
    pub apko_repositories: Vec<String>,
    pub apko_packages: Vec<String>,
    pub apko_archs: Vec<String>,
    pub apko_artifacts: Vec<ArtifactRef>,
    pub entrypoint: Vec<String>,
    pub cmd: Vec<String>,
    pub workdir: Option<String>,
    pub env: std::collections::HashMap<String, String>,
    pub image_ref: String,
    pub notes: Vec<String>,
}

impl BuildPlan {
    pub fn summary_lines(&self) -> Vec<String> {
        let mut lines = vec![
            format!("target: {}", self.target_name),
            format!("engine: {}", self.engine),
            format!("image: {}", self.image),
            format!("tag: {}", self.tag),
            format!("image ref: {}", self.image_ref),
            format!("context: {}", self.context.display()),
            format!("staging: {}", self.staging_dir.display()),
        ];

        if matches!(self.engine, EngineKind::Nix | EngineKind::Hybrid) {
            if let Some(ref flake) = self.nix_flake {
                lines.push(format!("nix flake: {}", flake.display()));
            }
            if let Some(ref output) = self.nix_output {
                lines.push(format!("nix output: {}", output));
            }
            if !self.nix_artifacts.is_empty() {
                let mapped = self
                    .nix_artifacts
                    .iter()
                    .map(|artifact| format!("{} → {}", artifact.source, artifact.destination))
                    .collect::<Vec<_>>()
                    .join(", ");
                lines.push(format!("nix artifacts: {mapped}"));
            }
        }
        if matches!(self.engine, EngineKind::Apko | EngineKind::Hybrid) {
            if let Some(ref cfg) = self.apko_config {
                lines.push(format!("apko config: {}", cfg.display()));
            } else {
                lines.push(format!(
                    "apko config: {} (generated)",
                    self.generated_apko.display()
                ));
            }
            if !self.apko_repositories.is_empty() {
                lines.push(format!(
                    "apko repositories: {}",
                    self.apko_repositories.join(", ")
                ));
            }
            if !self.apko_packages.is_empty() {
                lines.push(format!("apko packages: {}", self.apko_packages.join(", ")));
            }
            if let Some(ref base) = self.apko_base {
                lines.push(format!("apko base: {base}"));
            }
            if !self.apko_archs.is_empty() {
                lines.push(format!("apko archs: {}", self.apko_archs.join(", ")));
            }
            if !self.apko_artifacts.is_empty() {
                let mapped = self
                    .apko_artifacts
                    .iter()
                    .map(|artifact| format!("{} → {}", artifact.source, artifact.destination))
                    .collect::<Vec<_>>()
                    .join(", ");
                lines.push(format!("apko artifacts: {mapped}"));
            }
        }
        if !self.entrypoint.is_empty() {
            lines.push(format!("entrypoint: {:?}", self.entrypoint));
        }
        lines.push(format!("oci tarball: {}", self.oci_tarball.display()));

        for note in &self.notes {
            lines.push(format!("note: {}", note));
        }

        lines
    }
}
