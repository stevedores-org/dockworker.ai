//! Nix compile step for hybrid builds.

use std::io;
use std::path::{Path, PathBuf};
use std::process::Command;

use crate::engine::plan::BuildPlan;
use crate::error::{Error, Result};

pub struct NixEngine;

impl NixEngine {
    /// Run `nix build` and return the out-link path (`.dockworker/nix` by default).
    pub fn build(plan: &BuildPlan) -> Result<PathBuf> {
        let output = plan
            .nix_output
            .as_deref()
            .ok_or_else(|| Error::Validation("hybrid/nix build requires nix output attr".into()))?;

        let out_link = plan.context.join(".dockworker/nix");
        remove_out_link(&out_link)?;
        if let Some(parent) = out_link.parent() {
            std::fs::create_dir_all(parent).map_err(Error::Io)?;
        }

        Self::ensure_nix_available()?;

        let flake_ref = flake_reference(plan, output)?;
        tracing::info!(
            flake = %flake_ref,
            out = %out_link.display(),
            "running nix build"
        );

        let result = Command::new("nix")
            .args(["build", &flake_ref, "--out-link"])
            .arg(&out_link)
            .current_dir(&plan.context)
            .output()
            .map_err(|e| Error::Build(format!("failed to run nix build: {e}")))?;

        if !result.status.success() {
            let stderr = String::from_utf8_lossy(&result.stderr);
            let stdout = String::from_utf8_lossy(&result.stdout);
            return Err(Error::Build(format!(
                "nix build failed (exit {})\nstdout:\n{stdout}\nstderr:\n{stderr}",
                result.status.code().unwrap_or(-1)
            )));
        }

        if !out_link_is_valid(&out_link)? {
            return Err(Error::Build(format!(
                "nix build succeeded but out-link missing or broken: {}",
                out_link.display()
            )));
        }

        Ok(out_link)
    }

    fn ensure_nix_available() -> Result<()> {
        let status = Command::new("nix")
            .arg("--version")
            .stdout(std::process::Stdio::null())
            .stderr(std::process::Stdio::null())
            .status();

        match status {
            Ok(s) if s.success() => Ok(()),
            _ => Err(Error::Build(
                "nix CLI not found in PATH; install Nix for hybrid builds".into(),
            )),
        }
    }
}

impl Default for NixEngine {
    fn default() -> Self {
        Self
    }
}

/// Build a flake reference like `.#dockworker-api-static` or `rust-backend#api`.
pub fn flake_reference(plan: &BuildPlan, output: &str) -> Result<String> {
    let flake_path = plan
        .nix_flake
        .as_ref()
        .ok_or_else(|| Error::Validation("nix flake path not resolved in build plan".into()))?;

    let flake_dir = flake_path
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
        .unwrap_or(plan.context.as_path());

    if flake_dir == plan.context.as_path() {
        return Ok(format!(".#{output}"));
    }

    let rel = path_relative_to(&plan.context, flake_dir)?;
    if rel.as_os_str().is_empty() || rel == Path::new(".") {
        Ok(format!(".#{output}"))
    } else {
        Ok(format!("{}#{output}", rel.to_string_lossy()))
    }
}

fn path_relative_to(base: &Path, target: &Path) -> Result<PathBuf> {
    let (base, target) = match (base.canonicalize(), target.canonicalize()) {
        (Ok(b), Ok(t)) => (b, t),
        _ => (base.to_path_buf(), target.to_path_buf()),
    };

    let base_components: Vec<_> = base.components().collect();
    let target_components: Vec<_> = target.components().collect();

    let mut i = 0;
    while i < base_components.len()
        && i < target_components.len()
        && base_components[i] == target_components[i]
    {
        i += 1;
    }

    let mut rel = PathBuf::new();
    for _ in i..base_components.len() {
        rel.push("..");
    }
    for component in &target_components[i..] {
        rel.push(component.as_os_str());
    }

    if rel.as_os_str().is_empty() {
        rel.push(".");
    }

    Ok(rel)
}

fn remove_out_link(out_link: &Path) -> Result<()> {
    match std::fs::symlink_metadata(out_link) {
        Ok(meta) if meta.file_type().is_symlink() => {
            std::fs::remove_file(out_link).map_err(Error::Io)
        }
        Ok(_) => std::fs::remove_dir_all(out_link).map_err(Error::Io),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(Error::Io(e)),
    }
}

fn out_link_is_valid(out_link: &Path) -> Result<bool> {
    match std::fs::symlink_metadata(out_link) {
        Ok(meta) if meta.file_type().is_symlink() => Ok(out_link.exists()),
        Ok(meta) => Ok(meta.is_dir()),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(false),
        Err(e) => Err(Error::Io(e)),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::config::ArtifactRef;
    use crate::engine::EngineKind;
    use std::collections::HashMap;

    #[test]
    fn flake_reference_uses_dot_for_context_flake() {
        let plan = BuildPlan {
            target_name: "api".into(),
            engine: EngineKind::Hybrid,
            image: "api".into(),
            tag: "1".into(),
            context: PathBuf::from("/tmp/project"),
            staging_dir: PathBuf::from("/tmp/project/.dockworker/staging"),
            generated_apko: PathBuf::from("/tmp/project/.dockworker/generated/apko.yaml"),
            oci_tarball: PathBuf::from("/tmp/project/.dockworker/oci.tar"),
            nix_flake: Some(PathBuf::from("/tmp/project/flake.nix")),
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

        assert_eq!(
            flake_reference(&plan, "dockworker-api-static").unwrap(),
            ".#dockworker-api-static"
        );
    }

    #[test]
    fn remove_out_link_deletes_broken_symlink() {
        let temp = std::env::temp_dir().join(format!("dw-nix-link-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&temp).unwrap();
        let link = temp.join("nix");
        std::os::unix::fs::symlink("/nonexistent/nix/store/path", &link).unwrap();
        assert!(!link.exists());

        remove_out_link(&link).unwrap();
        assert!(link.symlink_metadata().is_err());

        let _ = std::fs::remove_dir_all(&temp);
    }
}
