//! Artifact staging for APKO builds.

use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

use glob::glob;

use crate::config::BuildConfig;
use crate::error::{Error, Result};

/// Reject absolute paths and `..` components (path traversal).
fn validate_safe_relative_path(path: &Path) -> Result<()> {
    if path.is_absolute() {
        return Err(Error::Build(format!(
            "invalid artifact path (absolute): {}",
            path.display()
        )));
    }
    if path.components().any(|c| {
        matches!(
            c,
            std::path::Component::ParentDir | std::path::Component::Prefix(_)
        )
    }) {
        return Err(Error::Build(format!(
            "invalid artifact path (contains parent dir or prefix): {}",
            path.display()
        )));
    }
    Ok(())
}

/// Component-wise check that `path` is `root` or a descendant (avoids `/foo` vs `/foo-bar`).
fn path_within_root(root: &Path, path: &Path) -> bool {
    let mut root_iter = root.components();
    for component in path.components() {
        match root_iter.next() {
            Some(r) if r == component => {}
            Some(_) => return false,
            None => return true,
        }
    }
    root_iter.next().is_none()
}

/// Ensure `dest` resolves inside `root` after parent directories exist.
fn ensure_within_root(root: &Path, dest: &Path) -> Result<()> {
    let root_canon = fs::canonicalize(root).map_err(Error::Io)?;
    let parent = dest
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
        .unwrap_or(root);
    fs::create_dir_all(parent).map_err(Error::Io)?;
    let parent_canon = fs::canonicalize(parent).map_err(Error::Io)?;
    if !path_within_root(&root_canon, &parent_canon) {
        return Err(Error::Build(format!(
            "path escapes staging dir: {}",
            dest.display()
        )));
    }
    Ok(())
}

/// Run optional install/build commands declared in `[build]`.
pub fn run_build_steps(context: &Path, build: &BuildConfig) -> Result<()> {
    if let Some(install) = build.install.as_deref() {
        run_shell(context, install)?;
    }
    if let Some(build_cmd) = build.build.as_deref() {
        run_shell(context, build_cmd)?;
    }
    Ok(())
}

fn run_shell(context: &Path, command: &str) -> Result<()> {
    tracing::info!(command, dir = %context.display(), "running build step");

    let output = if cfg!(target_os = "windows") {
        Command::new("cmd")
            .args(["/C", command])
            .current_dir(context)
            .output()
    } else {
        Command::new("sh")
            .args(["-ec", command])
            .current_dir(context)
            .output()
    }
    .map_err(|e| Error::Build(format!("failed to spawn build step '{command}': {e}")))?;

    // Echo the captured streams so operators see the real tool output even
    // when the parent process redirected stdio.
    if !output.stdout.is_empty() {
        tracing::info!(target: "dockworker::build_step", "{}", String::from_utf8_lossy(&output.stdout));
    }
    if !output.stderr.is_empty() {
        tracing::warn!(target: "dockworker::build_step", "{}", String::from_utf8_lossy(&output.stderr));
    }

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        let tail: String = stderr
            .lines()
            .rev()
            .take(40)
            .collect::<Vec<_>>()
            .into_iter()
            .rev()
            .collect::<Vec<_>>()
            .join("\n");
        return Err(Error::Build(format!(
            "build step failed with exit code {}: {command}\n--- stderr (last 40 lines) ---\n{tail}",
            output.status.code().unwrap_or(-1)
        )));
    }

    Ok(())
}

/// Copy artifact globs from `context` into `staging_dir`, preserving relative paths.
pub fn stage_artifacts(
    context: &Path,
    patterns: &[String],
    staging_dir: &Path,
    excludes: &[String],
) -> Result<Vec<PathBuf>> {
    if patterns.is_empty() {
        return Err(Error::Validation(
            "no APKO artifacts configured; set [targets.apko].artifacts or [build.output].include"
                .to_string(),
        ));
    }

    if staging_dir.exists() {
        fs::remove_dir_all(staging_dir).map_err(|e| {
            Error::Build(format!(
                "failed to clean staging dir {}: {e}",
                staging_dir.display()
            ))
        })?;
    }
    fs::create_dir_all(staging_dir).map_err(|e| {
        Error::Build(format!(
            "failed to create staging dir {}: {e}",
            staging_dir.display()
        ))
    })?;

    // Canonicalize the context boundary once. Lexical `starts_with(context)`
    // checks don't catch symlinks that point outside; only a canonical-path
    // comparison does. We do best-effort here: if canonicalize fails the
    // context just doesn't exist and the glob will return nothing.
    let canonical_context = fs::canonicalize(context).map_err(|e| {
        Error::Build(format!(
            "failed to canonicalize context {}: {e}",
            context.display()
        ))
    })?;

    let expanded = expand_glob_patterns(patterns);
    let mut staged = Vec::new();

    for pattern in &expanded {
        let glob_pattern = context.join(pattern);
        let glob_pattern = glob_pattern.to_string_lossy().replace('\\', "/");

        for entry in glob(&glob_pattern)
            .map_err(|e| Error::Build(format!("invalid artifact glob '{pattern}': {e}")))?
        {
            let source = entry.map_err(|e| Error::Build(format!("glob walk failed: {e}")))?;

            // Reject symlinks outright — `fs::copy` follows them and a link
            // pointing at e.g. /etc/passwd would bake host secrets into the
            // OCI image. If a user really wants symlink contents staged,
            // they can `cp -L` in a [build] step.
            let link_meta = fs::symlink_metadata(&source)
                .map_err(|e| Error::Build(format!("failed to stat {}: {e}", source.display())))?;
            if link_meta.file_type().is_symlink() {
                return Err(Error::Build(format!(
                    "refusing to stage symlink {} (would escape context)",
                    source.display()
                )));
            }

            let canonical_source = fs::canonicalize(&source).map_err(|e| {
                Error::Build(format!(
                    "failed to canonicalize source {}: {e}",
                    source.display()
                ))
            })?;
            if !path_within_root(&canonical_context, &canonical_source) {
                return Err(Error::Build(format!(
                    "refusing to stage {} — resolves outside context {}",
                    source.display(),
                    context.display()
                )));
            }

            let relative = source
                .strip_prefix(context)
                .unwrap_or(source.as_path())
                .to_path_buf();
            validate_safe_relative_path(&relative)?;

            if is_excluded(&relative, excludes) {
                continue;
            }

            if source.is_dir() {
                continue;
            }
            stage_file(staging_dir, &source, &relative, &mut staged)?;
        }
    }

    if staged.is_empty() {
        return Err(Error::Build(format!(
            "no files matched artifact patterns {:?} under {}",
            patterns,
            context.display()
        )));
    }

    staged.sort();
    staged.dedup();

    Ok(staged)
}

/// Copy selected paths from a Nix out-link into the APKO staging directory.
pub fn stage_nix_output(
    nix_out: &Path,
    artifacts: &[String],
    entrypoint: &[String],
    staging_dir: &Path,
) -> Result<Vec<PathBuf>> {
    if staging_dir.exists() {
        fs::remove_dir_all(staging_dir).map_err(Error::Io)?;
    }
    fs::create_dir_all(staging_dir).map_err(Error::Io)?;

    let paths = resolve_nix_artifact_paths(artifacts, entrypoint);
    let mut staged = Vec::new();

    for rel in paths {
        let rel_path = Path::new(&rel);
        validate_safe_relative_path(rel_path)?;
        let source = nix_out.join(rel_path);
        if !source.exists() {
            return Err(Error::Build(format!(
                "nix output missing artifact {} (looked in {})",
                rel,
                source.display()
            )));
        }
        if source.is_dir() {
            return Err(Error::Build(format!(
                "nix artifact {} is a directory; specify a file path",
                rel
            )));
        }
        stage_file(staging_dir, &source, rel_path, &mut staged)?;
    }

    Ok(staged)
}

fn resolve_nix_artifact_paths(artifacts: &[String], entrypoint: &[String]) -> Vec<String> {
    if !artifacts.is_empty() {
        return artifacts.to_vec();
    }

    if let Some(cmd) = entrypoint.first() {
        let rel = cmd.trim_start_matches('/');
        if !rel.is_empty() {
            return vec![rel.to_string()];
        }
    }

    vec!["bin/".to_string()]
}

fn stage_file(
    staging_dir: &Path,
    source: &Path,
    relative: &Path,
    staged: &mut Vec<PathBuf>,
) -> Result<()> {
    validate_safe_relative_path(relative)?;
    let dest = staging_dir.join(relative);
    ensure_within_root(staging_dir, &dest)?;
    fs::copy(source, &dest).map_err(|e| {
        Error::Build(format!(
            "failed to copy {} -> {}: {e}",
            source.display(),
            dest.display()
        ))
    })?;
    staged.push(dest);
    Ok(())
}

fn expand_glob_patterns(patterns: &[String]) -> Vec<String> {
    let mut expanded = Vec::new();
    for pattern in patterns {
        if let Some(prefix) = pattern.strip_suffix("/**") {
            expanded.push(format!("{prefix}/**/*"));
        } else {
            expanded.push(pattern.clone());
        }
    }
    expanded.sort();
    expanded.dedup();
    expanded
}

fn is_excluded(relative: &Path, excludes: &[String]) -> bool {
    let rel = relative.to_string_lossy();
    excludes.iter().any(|pattern| {
        glob::Pattern::new(pattern)
            .map(|p| p.matches(&rel))
            .unwrap_or(false)
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stages_globbed_files() {
        let temp = std::env::temp_dir().join(format!("dw-stage-{}", uuid::Uuid::new_v4()));
        fs::create_dir_all(temp.join("dist")).unwrap();
        fs::write(temp.join("dist/index.html"), b"hello").unwrap();

        let staging = temp.join("staging");
        let staged = stage_artifacts(&temp, &["dist/**".to_string()], &staging, &[]).unwrap();

        assert_eq!(staged.len(), 1);
        assert!(staging.join("dist/index.html").exists());
        let _ = fs::remove_dir_all(&temp);
    }

    #[test]
    fn stages_nix_store_binary() {
        let temp = std::env::temp_dir().join(format!("dw-nix-stage-{}", uuid::Uuid::new_v4()));
        fs::create_dir_all(temp.join("bin")).unwrap();
        fs::write(temp.join("bin/my-agent"), b"bin").unwrap();

        let staging = temp.join("staging");
        let staged = stage_nix_output(&temp, &["bin/my-agent".into()], &[], &staging).unwrap();

        assert_eq!(staged.len(), 1);
        assert!(staging.join("bin/my-agent").exists());
        let _ = fs::remove_dir_all(&temp);
    }

    #[test]
    fn rejects_empty_patterns() {
        let temp = std::env::temp_dir().join(format!("dw-stage-empty-{}", uuid::Uuid::new_v4()));
        fs::create_dir_all(&temp).unwrap();
        let err = stage_artifacts(&temp, &[], temp.join("staging").as_path(), &[]).unwrap_err();
        assert!(err.to_string().contains("no APKO artifacts"));
        let _ = fs::remove_dir_all(&temp);
    }

    #[test]
    fn rejects_path_traversal_in_nix_artifacts() {
        let temp =
            std::env::temp_dir().join(format!("dw-stage-traversal-{}", uuid::Uuid::new_v4()));
        fs::create_dir_all(temp.join("bin")).unwrap();
        fs::write(temp.join("bin/my-agent"), b"bin").unwrap();

        let staging = temp.join("staging");
        let err = stage_nix_output(&temp, &["../etc/passwd".into()], &[], &staging).unwrap_err();
        assert!(err.to_string().contains("invalid artifact path"));
        let _ = fs::remove_dir_all(&temp);
    }

    #[test]
    fn path_within_root_rejects_prefix_collision() {
        let root = Path::new("/tmp/myproj");
        let sibling = Path::new("/tmp/myproj-evil/secret");
        assert!(!path_within_root(root, sibling));
        assert!(path_within_root(root, Path::new("/tmp/myproj/bin/app")));
    }

    #[test]
    fn rejects_absolute_nix_artifact_path() {
        let temp = std::env::temp_dir().join(format!("dw-stage-abs-{}", uuid::Uuid::new_v4()));
        fs::create_dir_all(&temp).unwrap();
        let staging = temp.join("staging");
        let err = stage_nix_output(&temp, &["/bin/sh".into()], &[], &staging).unwrap_err();
        assert!(err.to_string().contains("invalid artifact path"));
        let _ = fs::remove_dir_all(&temp);
    }
}
