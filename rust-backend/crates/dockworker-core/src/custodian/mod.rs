//! Custodian Agent - Autonomous Git hygiene automation
//!
//! The Custodian Agent automatically manages repository health by:
//! - Purging stale branches that haven't been updated
//! - Removing merged branches that are no longer needed
//! - Protecting important branches (main, develop, release/*)
//!
//! This reduces security attack surface and prevents branch explosion.

mod agent;
mod models;

pub use agent::{CustodianAgent, GitHubAppCredentials, RateLimitInfo};
pub use models::{BranchInfo, CustodianConfig, PurgeResult, PurgeStats};
