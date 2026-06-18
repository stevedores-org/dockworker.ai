//! Agent card discovery endpoint

use axum::{extract::State, Json};
use dockworker_core::AgentCard;
use std::sync::Arc;

use crate::AppState;

/// GET /.well-known/agent-card.json
///
/// Returns the agent card metadata for MCP/A2A discovery
pub async fn get_agent_card(State(state): State<Arc<AppState>>) -> Json<AgentCard> {
    Json(state.agent_card.clone())
}
