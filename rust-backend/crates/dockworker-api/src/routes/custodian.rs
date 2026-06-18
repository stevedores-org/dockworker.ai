//! Custodian Agent API endpoints

use crate::AppState;
use axum::{
    extract::State,
    http::StatusCode,
    response::{IntoResponse, Response},
    Json,
};
use dockworker_core::{CustodianAgent, CustodianConfig};
use serde::{Deserialize, Serialize};
use std::sync::Arc;

/// API error response
#[derive(Serialize)]
struct ApiError {
    error: String,
    code: String,
}

impl ApiError {
    fn new(error: impl Into<String>, code: impl Into<String>) -> Self {
        Self {
            error: error.into(),
            code: code.into(),
        }
    }
}

/// Convert to HTTP response
fn error_response(status: StatusCode, error: ApiError) -> Response {
    (status, Json(error)).into_response()
}

/// Request to analyze a repository
#[derive(Deserialize)]
pub struct AnalyzeRequest {
    /// Repository in owner/repo format
    repository: String,
}

/// Request to purge branches
#[derive(Deserialize)]
pub struct PurgeRequest {
    /// Repositories to purge (owner/repo format)
    repositories: Vec<String>,

    /// Maximum branch age in days
    #[serde(default = "default_max_age")]
    max_age_days: u32,

    /// Whether to run in dry-run mode
    #[serde(default = "default_true")]
    dry_run: bool,

    /// Whether to purge merged branches
    #[serde(default = "default_true")]
    purge_merged: bool,

    /// Additional branch patterns to protect
    #[serde(default)]
    protected_patterns: Vec<String>,
}

fn default_max_age() -> u32 {
    90
}

fn default_true() -> bool {
    true
}

/// Response for branch analysis
#[derive(Serialize)]
pub struct AnalyzeResponse {
    repository: String,
    total_branches: u32,
    stale_branches: Vec<BranchSummary>,
    merged_branches: Vec<BranchSummary>,
    protected_branches: Vec<String>,
}

#[derive(Serialize)]
pub struct BranchSummary {
    name: String,
    age_days: u32,
    last_author: String,
}

/// POST /api/v1/custodian/analyze
///
/// Analyze a repository for stale and merged branches
pub async fn analyze(
    State(state): State<Arc<AppState>>,
    Json(req): Json<AnalyzeRequest>,
) -> Response {
    // Use shared agent from AppState (already authenticated at startup)
    let agent = state.get_custodian_agent().await.read().await;

    let branches = match agent.analyze_repository(&req.repository).await {
        Ok(branches) => branches,
        Err(e) => {
            tracing::error!(error = %e, repository = %req.repository, "Failed to analyze repository");
            return error_response(
                StatusCode::INTERNAL_SERVER_ERROR,
                ApiError::new(
                    format!("Failed to analyze repository: {}", e),
                    "ANALYZE_FAILED",
                ),
            );
        }
    };

    let config = agent.config();

    let stale_branches: Vec<BranchSummary> = branches
        .iter()
        .filter(|b| !b.is_protected && b.is_stale(config.max_age_days) && !b.is_merged)
        .map(|b| BranchSummary {
            name: b.name.clone(),
            age_days: b.age_days,
            last_author: b.last_commit_author.clone(),
        })
        .collect();

    let merged_branches: Vec<BranchSummary> = branches
        .iter()
        .filter(|b| !b.is_protected && b.is_merged)
        .map(|b| BranchSummary {
            name: b.name.clone(),
            age_days: b.age_days,
            last_author: b.last_commit_author.clone(),
        })
        .collect();

    let protected_branches: Vec<String> = branches
        .iter()
        .filter(|b| b.is_protected)
        .map(|b| b.name.clone())
        .collect();

    Json(AnalyzeResponse {
        repository: req.repository,
        total_branches: branches.len() as u32,
        stale_branches,
        merged_branches,
        protected_branches,
    })
    .into_response()
}

/// POST /api/v1/custodian/purge
///
/// Purge stale and merged branches from repositories
///
/// Note: This endpoint is protected and requires API key authentication
/// when DOCKWORKER_API_KEY is set. The purge operation modifies repository
/// state, so authentication is recommended for production use.
pub async fn purge(State(state): State<Arc<AppState>>, Json(req): Json<PurgeRequest>) -> Response {
    let mut protected = vec![
        "main".to_string(),
        "master".to_string(),
        "develop".to_string(),
        "release/*".to_string(),
        "hotfix/*".to_string(),
    ];
    protected.extend(req.protected_patterns);

    let config = CustodianConfig {
        max_age_days: req.max_age_days,
        protected_patterns: protected,
        dry_run: req.dry_run,
        purge_merged: req.purge_merged,
        repositories: req.repositories,
    };

    // Create a new agent with the custom config but using shared auth
    // We need write lock to potentially refresh token
    let mut shared_agent = state.get_custodian_agent().await.write().await;

    // Refresh token if needed before operation
    if let Err(e) = shared_agent.refresh_token_if_needed().await {
        tracing::warn!(error = %e, "Failed to refresh token, continuing with existing");
    }

    // Create agent with custom config
    let agent = CustodianAgent::new(config).with_env_auth().await;

    match agent.run().await {
        Ok(stats) => Json(stats).into_response(),
        Err(e) => {
            tracing::error!(error = %e, "Custodian run failed");
            error_response(
                StatusCode::INTERNAL_SERVER_ERROR,
                ApiError::new(format!("Purge operation failed: {}", e), "PURGE_FAILED"),
            )
        }
    }
}

/// GET /api/v1/custodian/config
///
/// Get the default custodian configuration
pub async fn get_config() -> Json<CustodianConfig> {
    Json(CustodianConfig::default())
}
