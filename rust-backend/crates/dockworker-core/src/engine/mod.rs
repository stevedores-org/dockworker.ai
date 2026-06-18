//! Build engine routing for dockworker.ai v2 (nix | apko | hybrid | auto).

pub(crate) mod apk_pack;
mod apko;
mod apko_gen;
mod hybrid;
mod kind;
mod nix;
mod plan;
mod router;
mod stage;

pub use apko::{resolve_git_sha, resolve_git_sha_in, ApkoBuildResult, ApkoEngine};
pub use hybrid::HybridEngine;
pub use kind::EngineKind;
pub use nix::{flake_reference, NixEngine};
pub use plan::BuildPlan;
pub use router::EngineRouter;
pub use stage::{run_build_steps, stage_artifacts, stage_nix_output};
