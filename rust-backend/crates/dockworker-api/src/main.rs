//! dockworker-api: HTTP API server for dockworker.ai
//!
//! Provides REST endpoints for:
//! - Agent card discovery (MCP/A2A)
//! - OCI packaging orchestration
//! - Governance & compliance validation
//! - ROI metrics

use anyhow::Context;
use axum::{
    extract::State,
    http::{header, Method},
    routing::{get, post},
    Json, Router,
};
use dockworker_core::AgentCard;
#[cfg(feature = "custodian")]
use dockworker_core::CustodianAgent;
use serde::Serialize;
use std::sync::Arc;
#[cfg(feature = "custodian")]
use tokio::sync::{OnceCell, RwLock};
use tower_http::{
    compression::{
        predicate::{NotForContentType, Predicate, SizeAbove},
        CompressionLayer,
    },
    cors::CorsLayer,
    trace::TraceLayer,
};
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};

mod routes;

use routes::{agent_card, compliance, packaging};
#[cfg(feature = "custodian")]
use routes::custodian;

/// Application state shared across handlers
#[derive(Clone)]
pub struct AppState {
    /// Agent card metadata
    pub agent_card: AgentCard,

    /// Service start time
    pub started_at: chrono::DateTime<chrono::Utc>,

    /// Shared Custodian agent (initialized lazily on first use)
    #[cfg(feature = "custodian")]
    pub custodian_agent: Arc<OnceCell<RwLock<CustodianAgent>>>,

    /// API key for authentication (optional, from DOCKWORKER_API_KEY env var)
    pub api_key: Option<String>,
}

impl AppState {
    async fn new() -> Self {
        let endpoint = std::env::var("DOCKWORKER_ENDPOINT")
            .unwrap_or_else(|_| "http://localhost:8080".to_string());

        let agent_card = AgentCard::from_env("DOCKWORKER_AGENT_CARD_JSON")
            .ok()
            .flatten()
            .unwrap_or_else(|| AgentCard::default_dockworker(&endpoint));

        // Optional API key for securing sensitive endpoints
        let api_key = std::env::var("DOCKWORKER_API_KEY").ok();

        Self {
            agent_card,
            started_at: chrono::Utc::now(),
            #[cfg(feature = "custodian")]
            custodian_agent: Arc::new(OnceCell::new()),
            api_key,
        }
    }

    /// Get or initialize the shared Custodian agent
    #[cfg(feature = "custodian")]
    pub async fn get_custodian_agent(&self) -> &RwLock<CustodianAgent> {
        self.custodian_agent
            .get_or_init(|| async {
                RwLock::new(CustodianAgent::with_defaults().with_env_auth().await)
            })
            .await
    }
}

/// Service info response
#[derive(Serialize)]
struct ServiceInfo {
    name: &'static str,
    version: &'static str,
    description: &'static str,
    endpoints: Vec<&'static str>,
}

/// Health check response
#[derive(Serialize)]
struct HealthResponse {
    status: &'static str,
    service: &'static str,
    version: &'static str,
    uptime_seconds: i64,
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    // Initialize tracing
    tracing_subscriber::registry()
        .with(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "dockworker_api=info,tower_http=info".into()),
        )
        .with(tracing_subscriber::fmt::layer().json())
        .init();

    // Get configuration from environment
    let port: u16 = std::env::var("PORT")
        .unwrap_or_else(|_| "8080".to_string())
        .parse()
        .context("PORT must be a valid number")?;

    let host = std::env::var("HOST").unwrap_or_else(|_| "0.0.0.0".to_string());

    // Get allowed CORS origins (defaults to localhost for dev, configure for production)
    let cors_origins: Vec<String> = std::env::var("CORS_ALLOWED_ORIGINS")
        .unwrap_or_else(|_| "http://localhost:3000,http://localhost:5173".to_string())
        .split(',')
        .map(|s| s.trim().to_string())
        .collect();

    tracing::info!(origins = ?cors_origins, "Configuring CORS");

    // Create application state (async to initialize GitHub auth)
    let state = Arc::new(AppState::new().await);

    // Build CORS layer with configured origins
    let cors = CorsLayer::new()
        .allow_origin(
            cors_origins
                .iter()
                .filter_map(|o| o.parse().ok())
                .collect::<Vec<_>>(),
        )
        .allow_methods([Method::GET, Method::POST, Method::OPTIONS])
        .allow_headers([header::CONTENT_TYPE, header::AUTHORIZATION, header::ACCEPT]);

    // Build router
    #[allow(unused_mut)]
    let mut app = Router::new()
        // Root endpoints
        .route("/", get(root))
        .route("/healthz", get(health))
        // Agent card discovery
        .route(
            "/.well-known/agent-card.json",
            get(agent_card::get_agent_card),
        )
        // Compliance endpoints
        .route("/api/v1/compliance/health", get(compliance::health))
        .route(
            "/api/v1/compliance/roi-summary",
            get(compliance::roi_summary),
        )
        .route("/api/v1/compliance/validate", post(compliance::validate))
        .route("/api/v1/compliance/scan", post(compliance::scan_secrets))
        // Packaging endpoints
        .route("/package/plan", post(packaging::plan_package))
        .route("/package", post(packaging::package_agent));

    #[cfg(feature = "custodian")]
    {
        app = app
            // Custodian endpoints
            .route("/api/v1/custodian/analyze", post(custodian::analyze))
            .route("/api/v1/custodian/purge", post(custodian::purge))
            .route("/api/v1/custodian/config", get(custodian::get_config));
    }

    let app = app
        // Add state and middleware
        .with_state(state)
        .layer(TraceLayer::new_for_http())
        .layer(CompressionLayer::new().compress_when(
            SizeAbove::new(1024)
                .and(NotForContentType::GRPC)
                .and(NotForContentType::IMAGES)
                .and(NotForContentType::SSE)
        ))
        .layer(cors);

    // Start server
    let addr = format!("{}:{}", host, port);
    tracing::info!("Starting dockworker-api on {}", addr);

    let listener = tokio::net::TcpListener::bind(&addr).await?;
    axum::serve(listener, app).await?;

    Ok(())
}

/// Root endpoint - service info
async fn root() -> Json<ServiceInfo> {
    Json(ServiceInfo {
        name: "dockworker-api",
        version: env!("CARGO_PKG_VERSION"),
        description: "AI agent packaging and OCI container orchestration service",
        endpoints: vec![
            "GET /healthz",
            "GET /.well-known/agent-card.json",
            "GET /api/v1/compliance/health",
            "GET /api/v1/compliance/roi-summary",
            "POST /api/v1/compliance/validate",
            "POST /api/v1/compliance/scan",
            "POST /package/plan",
            "POST /package",
            "POST /api/v1/custodian/analyze",
            "POST /api/v1/custodian/purge",
            "GET /api/v1/custodian/config",
        ],
    })
}

/// Health check endpoint
async fn health(State(state): State<Arc<AppState>>) -> Json<HealthResponse> {
    let uptime = chrono::Utc::now()
        .signed_duration_since(state.started_at)
        .num_seconds();

    Json(HealthResponse {
        status: "healthy",
        service: "dockworker-api",
        version: env!("CARGO_PKG_VERSION"),
        uptime_seconds: uptime,
    })
}
