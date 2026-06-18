//! dockworker-core: Core types and utilities for dockworker.ai
//!
//! This crate provides shared data structures, configuration parsing,
//! and core functionality used across the dockworker ecosystem.

pub mod agent_card;
pub mod apko_gen;
pub mod config;
#[cfg(feature = "custodian")]
pub mod custodian;
pub mod engine;
pub mod error;
pub mod gpu_detect;
pub mod packaging;

pub use agent_card::AgentCard;
pub use apko_gen::generate_apko_yaml;
pub use config::{DockworkerConfig, GpuConfig, TargetConfig};
#[cfg(feature = "custodian")]
pub use custodian::{
    CustodianAgent, CustodianConfig, GitHubAppCredentials, PurgeResult, PurgeStats,
};
pub use engine::{
    resolve_git_sha, resolve_git_sha_in, stage_artifacts, stage_nix_output, ApkoBuildResult,
    ApkoEngine, BuildPlan, EngineKind, EngineRouter, HybridEngine, NixEngine,
};
pub use error::{Error, Result};
pub use gpu_detect::{detect_gpu_frameworks, GpuDetectionResult};
pub use packaging::{plan_from_spec, PackageSpec};
