//! Agent Card - MCP/A2A metadata for inter-agent communication
//!
//! Exposes agent capabilities via `/.well-known/agent-card.json`
//! enabling service discovery in multi-agent systems.

use serde::{Deserialize, Serialize};
use std::collections::HashMap;

/// Agent Card metadata for MCP/A2A discovery
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AgentCard {
    /// Agent name identifier
    pub name: String,

    /// Semantic version
    pub version: String,

    /// Human-readable description
    pub description: String,

    /// Base endpoint URL
    pub endpoint: String,

    /// List of capabilities this agent provides
    pub capabilities: Vec<AgentCapability>,

    /// MCP server endpoints this agent exposes
    #[serde(default)]
    pub mcp_servers: Vec<String>,

    /// Authentication configuration
    #[serde(default)]
    pub auth: AgentAuth,

    /// Additional metadata
    #[serde(default)]
    pub metadata: HashMap<String, serde_json::Value>,
}

/// A capability that an agent can perform
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AgentCapability {
    /// Unique capability identifier
    pub id: String,

    /// Human-readable description
    pub description: String,

    /// Input schema (JSON Schema subset)
    #[serde(default)]
    pub input_schema: HashMap<String, String>,

    /// Output schema (JSON Schema subset)
    #[serde(default)]
    pub output_schema: HashMap<String, String>,
}

/// Authentication configuration for the agent
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct AgentAuth {
    /// Authentication type (e.g., "bearer", "api_key", "none")
    #[serde(default = "default_auth_type")]
    pub auth_type: String,

    /// Whether authentication is required
    #[serde(default)]
    pub required: bool,

    /// OAuth2/OIDC configuration if applicable
    #[serde(default)]
    pub oauth2: Option<OAuth2Config>,
}

fn default_auth_type() -> String {
    "none".to_string()
}

/// OAuth2/OIDC configuration
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OAuth2Config {
    /// Authorization endpoint
    pub authorization_url: String,

    /// Token endpoint
    pub token_url: String,

    /// Required scopes
    #[serde(default)]
    pub scopes: Vec<String>,
}

impl AgentCard {
    /// Create a new AgentCard with required fields
    pub fn new(
        name: impl Into<String>,
        version: impl Into<String>,
        endpoint: impl Into<String>,
    ) -> Self {
        Self {
            name: name.into(),
            version: version.into(),
            description: String::new(),
            endpoint: endpoint.into(),
            capabilities: Vec::new(),
            mcp_servers: Vec::new(),
            auth: AgentAuth::default(),
            metadata: HashMap::new(),
        }
    }

    /// Set the description
    pub fn with_description(mut self, description: impl Into<String>) -> Self {
        self.description = description.into();
        self
    }

    /// Add a capability
    pub fn with_capability(mut self, capability: AgentCapability) -> Self {
        self.capabilities.push(capability);
        self
    }

    /// Add an MCP server endpoint
    pub fn with_mcp_server(mut self, server: impl Into<String>) -> Self {
        self.mcp_servers.push(server.into());
        self
    }

    /// Load from JSON string
    pub fn from_json(json: &str) -> crate::Result<Self> {
        Ok(serde_json::from_str(json)?)
    }

    /// Load from environment variable
    pub fn from_env(var_name: &str) -> crate::Result<Option<Self>> {
        match std::env::var(var_name) {
            Ok(json) => Ok(Some(Self::from_json(&json)?)),
            Err(std::env::VarError::NotPresent) => Ok(None),
            Err(e) => Err(crate::Error::Config(format!(
                "Failed to read {}: {}",
                var_name, e
            ))),
        }
    }

    /// Create default dockworker agent card
    pub fn default_dockworker(endpoint: impl Into<String>) -> Self {
        let endpoint = endpoint.into();

        Self::new("dockworker", env!("CARGO_PKG_VERSION"), &endpoint)
            .with_description(
                "AI agent packaging and OCI container orchestration service. \
                 Converts AI agents and models into production-ready containers.",
            )
            .with_capability(AgentCapability {
                id: "package_agent".to_string(),
                description: "Package an AI agent into an OCI container".to_string(),
                input_schema: [
                    ("agent_name".to_string(), "string".to_string()),
                    ("runtime".to_string(), "string".to_string()),
                    ("package_type".to_string(), "string".to_string()),
                ]
                .into_iter()
                .collect(),
                output_schema: [
                    ("image_tag".to_string(), "string".to_string()),
                    ("success".to_string(), "boolean".to_string()),
                ]
                .into_iter()
                .collect(),
            })
            .with_capability(AgentCapability {
                id: "validate_governance".to_string(),
                description: "Validate resource against governance policies".to_string(),
                input_schema: [
                    ("resource_type".to_string(), "string".to_string()),
                    ("resource_data".to_string(), "object".to_string()),
                ]
                .into_iter()
                .collect(),
                output_schema: [
                    ("valid".to_string(), "boolean".to_string()),
                    ("violations".to_string(), "array".to_string()),
                ]
                .into_iter()
                .collect(),
            })
            .with_capability(AgentCapability {
                id: "scan_secrets".to_string(),
                description: "Scan content for PII and secrets".to_string(),
                input_schema: [("content".to_string(), "string".to_string())]
                    .into_iter()
                    .collect(),
                output_schema: [
                    ("safe".to_string(), "boolean".to_string()),
                    ("detected".to_string(), "object".to_string()),
                ]
                .into_iter()
                .collect(),
            })
            .with_mcp_server(format!("{}/mcp", endpoint))
    }
}

impl AgentCapability {
    /// Create a new capability
    pub fn new(id: impl Into<String>, description: impl Into<String>) -> Self {
        Self {
            id: id.into(),
            description: description.into(),
            input_schema: HashMap::new(),
            output_schema: HashMap::new(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_agent_card_creation() {
        let card = AgentCard::new("test-agent", "1.0.0", "http://localhost:8080")
            .with_description("Test agent")
            .with_capability(AgentCapability::new("test", "Test capability"));

        assert_eq!(card.name, "test-agent");
        assert_eq!(card.version, "1.0.0");
        assert_eq!(card.capabilities.len(), 1);
    }

    #[test]
    fn test_agent_card_json_roundtrip() {
        let card = AgentCard::default_dockworker("http://localhost:8080");
        let json = serde_json::to_string(&card).unwrap();
        let parsed: AgentCard = serde_json::from_str(&json).unwrap();
        assert_eq!(card.name, parsed.name);
    }
}
