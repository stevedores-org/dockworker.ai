//! APKO OCI assembly engine.

use std::path::{Path, PathBuf};
use std::process::Command;

use crate::config::DockworkerConfig;
use crate::engine::apk_pack::pack_local_repo;
use crate::engine::apko_gen::write_apko_config;
use crate::engine::plan::BuildPlan;
use crate::engine::stage::{run_build_steps, stage_artifacts};
use crate::error::{Error, Result};

/// Result of a successful APKO build.
#[derive(Debug, Clone)]
pub struct ApkoBuildResult {
    pub oci_tarball: PathBuf,
    pub apko_config: PathBuf,
    pub sbom: Option<PathBuf>,
    pub image_ref: String,
}

pub struct ApkoEngine<'a> {
    config: &'a DockworkerConfig,
}

impl<'a> ApkoEngine<'a> {
    pub fn new(config: &'a DockworkerConfig) -> Self {
        Self { config }
    }

    /// Execute a full APKO build: optional compile steps, stage, generate config, `apko build`.
    pub fn build(&self, plan: &BuildPlan, skip_build_steps: bool) -> Result<ApkoBuildResult> {
        if !skip_build_steps && self.has_build_steps() {
            run_build_steps(&plan.context, &self.config.build)?;
        }

        // Skip staging when the user supplied a fully-authored apko config
        // override — we treat their config as the source of truth and don't
        // assume it references our `.dockworker/staging` layout at all.
        if plan.apko_config.is_none() {
            let patterns: Vec<String> = plan
                .apko_artifacts
                .iter()
                .map(|artifact| artifact.source.clone())
                .collect();
            stage_artifacts(
                &plan.context,
                &patterns,
                &plan.staging_dir,
                &self.config.build.output.exclude,
            )?;
        }

        self.pack_staged(plan)
    }

    /// Generate APKO config (or use the override) and run `apko build` against
    /// an already-staged directory. Hybrid engines call this directly after
    /// staging via `stage_nix_output`.
    pub fn pack_staged(&self, plan: &BuildPlan) -> Result<ApkoBuildResult> {
        validate_image_ref(&plan.image_ref)?;
        self.ensure_apko_available()?;
        let apko_config = if let Some(ref path) = plan.apko_config {
            if !path.exists() {
                return Err(Error::Apko(format!(
                    "apko config override not found: {}",
                    path.display()
                )));
            }
            path.clone()
        } else {
            pack_local_repo(plan, self.config, &plan.staging_dir)?;
            write_apko_config(plan, self.config, &plan.staging_dir, &plan.generated_apko)?
        };

        self.run_apko_build(plan, &apko_config, plan.apko_config.is_none())?;

        let sbom = sbom_path(&plan.oci_tarball);
        Ok(ApkoBuildResult {
            oci_tarball: plan.oci_tarball.clone(),
            apko_config,
            sbom,
            image_ref: plan.image_ref.clone(),
        })
    }

    fn has_build_steps(&self) -> bool {
        self.config.build.install.is_some() || self.config.build.build.is_some()
    }

    /// Verify `apko` is on PATH. Public so `HybridEngine::build` can fail-fast
    /// BEFORE spending time on the Nix step.
    pub fn ensure_apko_available(&self) -> Result<()> {
        let status = Command::new("apko")
            .arg("version")
            .stdout(std::process::Stdio::null())
            .stderr(std::process::Stdio::null())
            .status();

        match status {
            Ok(s) if s.success() => Ok(()),
            _ => Err(Error::Apko(
                "apko CLI not found in PATH; install from https://github.com/chainguard-dev/apko"
                    .to_string(),
            )),
        }
    }

    fn run_apko_build(
        &self,
        plan: &BuildPlan,
        apko_config: &Path,
        generated_with_local_apk: bool,
    ) -> Result<()> {
        if let Some(parent) = plan.oci_tarball.parent() {
            std::fs::create_dir_all(parent).map_err(Error::Io)?;
        }

        tracing::info!(
            config = %apko_config.display(),
            image = %plan.image_ref,
            output = %plan.oci_tarball.display(),
            "running apko build"
        );

        let mut cmd = Command::new("apko");
        cmd.arg("build");
        if generated_with_local_apk {
            cmd.arg("--ignore-signatures");
            // Hybrid/APKO staging produces a host-arch binary; avoid failing CI on
            // multi-arch yaml when only the build host's APK exists.
            if plan.apko_archs.len() > 1 {
                tracing::warn!(
                    requested_archs = ?plan.apko_archs,
                    "hybrid @local APK staging is host-arch only; forcing `apko --arch host` \
                     and ignoring the other requested architectures"
                );
            }
            cmd.arg("--arch").arg("host");
        }
        cmd
            // `--` ends apko's flag parsing — positional args after this point
            // can begin with `-` without being misinterpreted as flags.
            .arg("--")
            .arg(apko_config)
            .arg(&plan.image_ref)
            .arg(&plan.oci_tarball)
            .current_dir(&plan.context);

        let output = cmd
            .output()
            .map_err(|e| Error::Apko(format!("failed to run apko build: {e}")))?;

        if !output.status.success() {
            let stderr = String::from_utf8_lossy(&output.stderr);
            let stdout = String::from_utf8_lossy(&output.stdout);
            return Err(Error::Apko(format!(
                "apko build failed (exit {})\nstdout:\n{stdout}\nstderr:\n{stderr}",
                output.status.code().unwrap_or(-1)
            )));
        }

        if !plan.oci_tarball.exists() {
            return Err(Error::Apko(format!(
                "apko build succeeded but output missing: {}",
                plan.oci_tarball.display()
            )));
        }

        Ok(())
    }
}

fn sbom_path(oci_tarball: &Path) -> Option<PathBuf> {
    let sbom = oci_tarball.with_extension("tar.sbom.json");
    if sbom.exists() {
        Some(sbom)
    } else {
        let alt = oci_tarball.with_extension("sbom.json");
        if alt.exists() {
            Some(alt)
        } else {
            None
        }
    }
}

/// Resolve git SHA for tag substitution from env or git, with the git fallback
/// scoped to `cwd` (typically the directory containing dockworker.toml) so we
/// don't accidentally pick up the SHA of an enclosing repository.
pub fn resolve_git_sha_in(cwd: Option<&Path>) -> Option<String> {
    for var in ["GITHUB_SHA", "GIT_SHA"] {
        if let Ok(sha) = std::env::var(var) {
            let sha = sha.trim();
            if !sha.is_empty() {
                return Some(sha.to_string());
            }
        }
    }

    let mut cmd = Command::new("git");
    cmd.args(["rev-parse", "HEAD"]);
    if let Some(dir) = cwd.filter(|p| !p.as_os_str().is_empty()) {
        cmd.current_dir(dir);
    }
    let output = cmd.output().ok()?;
    if !output.status.success() {
        return None;
    }
    let sha = String::from_utf8(output.stdout).ok()?;
    let sha = sha.trim();
    if sha.is_empty() {
        None
    } else {
        Some(sha.to_string())
    }
}

/// Back-compat shim — prefer `resolve_git_sha_in(Some(&dir))` so the git
/// fallback runs in the repo being built, not the process cwd.
pub fn resolve_git_sha() -> Option<String> {
    resolve_git_sha_in(None)
}

/// Reject image references whose argv form would be misparsed by tools
/// downstream (apko, docker, crane all parse leading `-` as flags).
fn validate_image_ref(image_ref: &str) -> Result<()> {
    if image_ref.is_empty() {
        return Err(Error::Validation(
            "computed image reference is empty; check [registry].url / [oci.image]".to_string(),
        ));
    }
    if image_ref.starts_with('-') {
        return Err(Error::Validation(format!(
            "image reference {image_ref:?} begins with '-' which would be parsed as a flag; \
             check [oci.image].tag and [registry].url"
        )));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolve_git_sha_does_not_panic() {
        let _ = resolve_git_sha();
        let _ = resolve_git_sha_in(None);
        let _ = resolve_git_sha_in(Some(Path::new(".")));
    }

    #[test]
    fn validate_image_ref_rejects_empty_and_leading_dash() {
        assert!(validate_image_ref("").is_err());
        assert!(validate_image_ref("-debug").is_err());
        assert!(validate_image_ref("local/web:1.0.0").is_ok());
        assert!(validate_image_ref("ghcr.io/stevedores-org/web:1.0.0-abc").is_ok());
    }
}
