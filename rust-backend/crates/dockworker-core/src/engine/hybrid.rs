//! Hybrid build engine: Nix compile → stage → APKO pack.

use crate::config::DockworkerConfig;
use crate::engine::apko::{ApkoBuildResult, ApkoEngine};
use crate::engine::nix::NixEngine;
use crate::engine::plan::BuildPlan;
use crate::engine::stage::stage_nix_output;
use crate::error::Result;

pub struct HybridEngine<'a> {
    config: &'a DockworkerConfig,
}

impl<'a> HybridEngine<'a> {
    pub fn new(config: &'a DockworkerConfig) -> Self {
        Self { config }
    }

    /// Nix compile → copy artifacts to staging → APKO OCI assembly.
    pub fn build(&self, plan: &BuildPlan) -> Result<ApkoBuildResult> {
        let apko = ApkoEngine::new(self.config);

        // Fail fast on missing apko BEFORE the (potentially multi-minute) Nix
        // build step. `pack_staged` doesn't re-check, so this is the only
        // place the Hybrid path gets early-fail behavior on a missing CLI.
        apko.ensure_apko_available()?;

        let nix_out = NixEngine::build(plan)?;
        tracing::info!(out = %nix_out.display(), "nix build complete");

        let nix_paths: Vec<String> = plan
            .nix_artifacts
            .iter()
            .map(|artifact| artifact.source.clone())
            .collect();
        stage_nix_output(&nix_out, &nix_paths, &plan.entrypoint, &plan.staging_dir)?;
        tracing::info!(staging = %plan.staging_dir.display(), "artifacts staged for APKO");

        apko.pack_staged(plan)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::config::ArtifactRef;
    use crate::engine::stage::stage_nix_output;
    use crate::engine::EngineKind;
    use std::collections::HashMap;
    use std::fs;
    use std::path::PathBuf;

    #[test]
    fn hybrid_staging_pipeline_from_nix_out_link() {
        let temp = std::env::temp_dir().join(format!("dw-hybrid-{}", uuid::Uuid::new_v4()));
        fs::create_dir_all(temp.join("bin")).unwrap();
        fs::write(temp.join("bin/dockworker-api"), b"elf").unwrap();

        let staging = temp.join("staging");
        stage_nix_output(
            &temp,
            &["bin/dockworker-api".to_string()],
            &["/bin/dockworker-api".to_string()],
            &staging,
        )
        .unwrap();

        assert!(staging.join("bin/dockworker-api").exists());
        let _ = fs::remove_dir_all(&temp);
    }

    #[test]
    fn hybrid_engine_requires_nix_output_in_plan() {
        let config = DockworkerConfig::from_toml(
            r#"
            id = "api"
            engine = "hybrid"
            [[targets]]
            name = "api"
            image = "api"
              [targets.nix]
              output = "dockworker-api-static"
              artifacts = ["bin/dockworker-api"]
        "#,
        )
        .unwrap();

        let plan = BuildPlan {
            target_name: "api".into(),
            engine: EngineKind::Hybrid,
            image: "api".into(),
            tag: "1".into(),
            context: PathBuf::from("."),
            staging_dir: PathBuf::from(".dockworker/staging"),
            generated_apko: PathBuf::from(".dockworker/generated/apko.yaml"),
            oci_tarball: PathBuf::from(".dockworker/oci.tar"),
            nix_flake: Some(PathBuf::from("flake.nix")),
            nix_output: Some("dockworker-api-static".into()),
            nix_artifacts: vec![ArtifactRef {
                source: "bin/dockworker-api".into(),
                destination: "/bin/dockworker-api".into(),
            }],
            apko_config: None,
            apko_base: None,
            apko_repositories: vec![],
            apko_packages: vec![],
            apko_archs: vec!["amd64".into()],
            apko_artifacts: vec![],
            entrypoint: vec!["/bin/dockworker-api".into()],
            cmd: vec![],
            workdir: None,
            env: HashMap::new(),
            image_ref: "local/api:1".into(),
            notes: vec![],
        };

        let err = HybridEngine::new(&config).build(&plan).unwrap_err();
        assert!(
            err.to_string().contains("nix")
                || err.to_string().contains("apko")
                || err.to_string().contains("Nix"),
            "expected toolchain error, got: {err}"
        );
    }
}
