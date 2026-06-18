use crate::custodian::models::{AnalyzeRequest, CustodianConfig, PurgeRequest, PurgeResult};
use axum::{
    extract::State,
    http::StatusCode,
    routing::{get, post},
    Json, Router,
};
use std::sync::Arc;
use tokio::sync::RwLock;

use super::agent::CustodianAgent;

/// Shared application state.
///
/// Uses `RwLock` instead of `Mutex` so read-only operations (config, health)
/// do not block behind long-running audit/purge operations. Only mutating
/// operations (which need `&mut self` for token refresh) take a write lock.
pub struct AppState {
    pub agent: RwLock<CustodianAgent>,
}

/// Create the custodian router.
pub fn router() -> Router<Arc<AppState>> {
    Router::new()
        .route("/analyze", post(analyze))
        .route("/purge", post(purge))
        .route("/config", get(config))
}

async fn analyze(
    State(state): State<Arc<AppState>>,
    Json(payload): Json<AnalyzeRequest>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<serde_json::Value>)> {
    let mut agent = state.agent.write().await;

    match agent.audit_repository(&payload.owner, &payload.repo).await {
        Ok(branches) => {
            let total = branches.len();
            Ok(Json(serde_json::json!({
                "owner": payload.owner,
                "repo": payload.repo,
                "branches": branches,
                "total": total,
            })))
        }
        Err(e) => Err((
            StatusCode::BAD_GATEWAY,
            Json(serde_json::json!({ "error": e.to_string() })),
        )),
    }
}

async fn purge(
    State(state): State<Arc<AppState>>,
    Json(payload): Json<PurgeRequest>,
) -> Result<Json<PurgeResult>, (StatusCode, Json<serde_json::Value>)> {
    let mut agent = state.agent.write().await;

    match agent
        .purge_branches(
            &payload.owner,
            &payload.repo,
            &payload.branches,
            payload.dry_run,
        )
        .await
    {
        Ok(result) => Ok(Json(result)),
        Err(e) => Err((
            StatusCode::BAD_GATEWAY,
            Json(serde_json::json!({ "error": e.to_string() })),
        )),
    }
}

async fn config(State(state): State<Arc<AppState>>) -> Json<CustodianConfig> {
    let agent = state.agent.read().await;
    Json(agent.config().clone())
}

/// Health check handler (used from main.rs).
pub async fn health() -> Json<serde_json::Value> {
    Json(serde_json::json!({
        "status": "ok",
        "service": "dockworker-custodian",
    }))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::github_auth::GitHubAuth;
    use axum::body::Body;
    use axum::http::Request;
    use http_body_util::BodyExt;
    use tower::ServiceExt;

    fn test_app_state() -> Arc<AppState> {
        let auth = GitHubAuth::unauthenticated();
        let config = CustodianConfig::default();
        let agent = CustodianAgent::new(auth, config);
        Arc::new(AppState {
            agent: RwLock::new(agent),
        })
    }

    #[tokio::test]
    async fn test_health_endpoint() {
        let app = Router::new().route("/health", get(health));

        let resp = app
            .oneshot(
                Request::builder()
                    .uri("/health")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();

        assert_eq!(resp.status(), StatusCode::OK);

        let body = resp.into_body().collect().await.unwrap().to_bytes();
        let json: serde_json::Value = serde_json::from_slice(&body).unwrap();
        assert_eq!(json["status"], "ok");
        assert_eq!(json["service"], "dockworker-custodian");
    }

    #[tokio::test]
    async fn test_config_endpoint() {
        let state = test_app_state();
        let app = Router::new()
            .route("/custodian/config", get(config))
            .with_state(state);

        let resp = app
            .oneshot(
                Request::builder()
                    .uri("/custodian/config")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();

        assert_eq!(resp.status(), StatusCode::OK);

        let body = resp.into_body().collect().await.unwrap().to_bytes();
        let json: serde_json::Value = serde_json::from_slice(&body).unwrap();
        assert_eq!(json["max_age_days"], 90);
        assert_eq!(json["dry_run"], true);
    }
}
