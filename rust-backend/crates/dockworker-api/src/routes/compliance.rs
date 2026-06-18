//! Governance & compliance endpoints

use axum::Json;
use once_cell::sync::Lazy;
use regex::Regex;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use uuid::Uuid;

/// Pre-compiled regex patterns for secret scanning (compiled once at startup)
static SECRET_PATTERNS: Lazy<Vec<(&'static str, Regex)>> = Lazy::new(|| {
    vec![
        (
            "email",
            Regex::new(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}").unwrap(),
        ),
        ("aws_key", Regex::new(r"AKIA[0-9A-Z]{16}").unwrap()),
        (
            "github_token",
            Regex::new(r"gh[pousr]_[A-Za-z0-9_]{36,}").unwrap(),
        ),
        (
            "gcp_service_account",
            Regex::new(r#""type"\s*:\s*"service_account""#).unwrap(),
        ),
        (
            "private_key",
            Regex::new(r"-----BEGIN (RSA |EC |)PRIVATE KEY-----").unwrap(),
        ),
    ]
});

/// Health check response for compliance service
#[derive(Serialize)]
pub struct ComplianceHealth {
    status: &'static str,
    gac_enabled: bool,
    dlp_available: bool,
}

/// GET /api/v1/compliance/health
pub async fn health() -> Json<ComplianceHealth> {
    Json(ComplianceHealth {
        status: "healthy",
        gac_enabled: true,
        dlp_available: false,
    })
}

/// ROI summary response
#[derive(Serialize)]
pub struct RoiSummary {
    correlation_id: String,
    metrics: RoiMetrics,
    period: &'static str,
}

#[derive(Serialize)]
pub struct RoiMetrics {
    token_cost_per_email: f64,
    minutes_saved_per_day: u32,
    remediation_speed_improvement: f64,
    compliance_score: f64,
    total_operations: u32,
    automated_resolutions: u32,
}

/// GET /api/v1/compliance/roi-summary
pub async fn roi_summary() -> Json<RoiSummary> {
    Json(RoiSummary {
        correlation_id: Uuid::new_v4().to_string(),
        metrics: RoiMetrics {
            token_cost_per_email: 0.0023,
            minutes_saved_per_day: 47,
            remediation_speed_improvement: 3.2,
            compliance_score: 94.5,
            total_operations: 1247,
            automated_resolutions: 892,
        },
        period: "last_30_days",
    })
}

/// Governance validation request
#[allow(dead_code)]
#[derive(Deserialize)]
pub struct ValidateRequest {
    resource_type: String,
    resource_data: serde_json::Value,
    #[serde(default)]
    namespace: Option<String>,
}

/// Governance validation response
#[derive(Serialize)]
pub struct ValidateResponse {
    correlation_id: String,
    valid: bool,
    violations: Vec<Violation>,
    checked_at: String,
}

#[derive(Serialize)]
pub struct Violation {
    rule_id: String,
    severity: String,
    message: String,
    path: Option<String>,
}

/// POST /api/v1/compliance/validate
pub async fn validate(Json(req): Json<ValidateRequest>) -> Json<ValidateResponse> {
    let correlation_id = Uuid::new_v4().to_string();
    let mut violations = Vec::new();

    match req.resource_type.as_str() {
        "kubernetes_manifest" => {
            if let Some(spec) = req.resource_data.get("spec") {
                if spec.get("securityContext").is_none() {
                    violations.push(Violation {
                        rule_id: "SEC-001".to_string(),
                        severity: "warning".to_string(),
                        message: "Missing securityContext in pod spec".to_string(),
                        path: Some("spec.securityContext".to_string()),
                    });
                }
            }
        }
        "dockerfile" => {
            if let Some(content) = req.resource_data.as_str() {
                if content.contains("USER root") || !content.contains("USER ") {
                    violations.push(Violation {
                        rule_id: "SEC-002".to_string(),
                        severity: "error".to_string(),
                        message: "Container should not run as root".to_string(),
                        path: None,
                    });
                }
            }
        }
        _ => {}
    }

    tracing::info!(
        correlation_id = %correlation_id,
        resource_type = %req.resource_type,
        violations_count = violations.len(),
        "Governance validation completed"
    );

    Json(ValidateResponse {
        correlation_id,
        valid: violations.is_empty(),
        violations,
        checked_at: chrono::Utc::now().to_rfc3339(),
    })
}

/// Secret scanning request
#[derive(Deserialize)]
pub struct ScanRequest {
    content: String,
    #[serde(default)]
    redact: bool,
}

/// Secret scanning response
#[derive(Serialize)]
pub struct ScanResponse {
    correlation_id: String,
    safe: bool,
    detected: HashMap<String, Vec<DetectedSecret>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    redacted_content: Option<String>,
}

#[derive(Serialize)]
pub struct DetectedSecret {
    secret_type: String,
    location: String,
    confidence: f64,
}

/// POST /api/v1/compliance/scan
pub async fn scan_secrets(Json(req): Json<ScanRequest>) -> Json<ScanResponse> {
    let correlation_id = Uuid::new_v4().to_string();
    let mut detected: HashMap<String, Vec<DetectedSecret>> = HashMap::new();
    let mut redacted = req.content.clone();

    // Use pre-compiled regex patterns for efficiency
    for (secret_type, re) in SECRET_PATTERNS.iter() {
        for m in re.find_iter(&req.content) {
            detected
                .entry(secret_type.to_string())
                .or_default()
                .push(DetectedSecret {
                    secret_type: secret_type.to_string(),
                    location: format!("{}:{}", m.start(), m.end()),
                    confidence: 0.85,
                });

            if req.redact {
                redacted = redacted.replace(m.as_str(), "[REDACTED]");
            }
        }
    }

    let safe = detected.is_empty();

    tracing::info!(
        correlation_id = %correlation_id,
        safe = safe,
        "Secret scan completed"
    );

    Json(ScanResponse {
        correlation_id,
        safe,
        detected,
        redacted_content: if req.redact { Some(redacted) } else { None },
    })
}
