use axum::{routing::get, Router};
use dockworker_custodian::custodian::{self, routes::AppState};
use dockworker_custodian::github_auth::{self, AuthKind, GitHubAppCredentials};
use std::net::SocketAddr;
use std::sync::Arc;
use tokio::sync::RwLock;
use tracing::info;

#[tokio::main]
async fn main() {
    // Initialize tracing
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "dockworker_custodian=info,tower_http=info".into()),
        )
        .init();

    // Authenticate from environment (App > Token > Unauthenticated)
    let auth = github_auth::authenticate_from_env()
        .await
        .unwrap_or_else(|e| {
            tracing::warn!("Auth failed, running unauthenticated: {}", e);
            github_auth::GitHubAuth::unauthenticated()
        });

    info!("Authentication mode: {:?}", auth.kind);

    let config = custodian::models::CustodianConfig::default();

    // For App auth, store credentials so the agent can refresh expired tokens.
    // Token and Unauthenticated modes don't need credentials for refresh.
    let agent = if auth.kind == AuthKind::App {
        let credentials = GitHubAppCredentials {
            app_id: std::env::var("GITHUB_APP_ID")
                .expect("GITHUB_APP_ID required for App auth")
                .parse()
                .expect("GITHUB_APP_ID must be a valid u64"),
            installation_id: std::env::var("GITHUB_INSTALLATION_ID")
                .expect("GITHUB_INSTALLATION_ID required for App auth")
                .parse()
                .expect("GITHUB_INSTALLATION_ID must be a valid u64"),
            private_key: std::env::var("GITHUB_APP_PRIVATE_KEY")
                .expect("GITHUB_APP_PRIVATE_KEY required for App auth"),
        };
        info!("Storing App credentials for token refresh");
        custodian::agent::CustodianAgent::new_with_credentials(auth, config, credentials)
    } else {
        custodian::agent::CustodianAgent::new(auth, config)
    };

    let state = Arc::new(AppState {
        agent: RwLock::new(agent),
    });

    let app = Router::new()
        .route("/health", get(custodian::routes::health))
        .nest("/custodian", custodian::router())
        .with_state(state);

    let addr = SocketAddr::from(([0, 0, 0, 0], 3001));
    info!("Starting Custodian Agent on {}", addr);

    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("Failed to bind to port 3001 — is another instance running?");
    axum::serve(listener, app)
        .await
        .expect("Server exited with error");
}
