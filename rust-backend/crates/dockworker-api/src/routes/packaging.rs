//! Agent packaging endpoints

use std::path::Path;

use axum::{http::StatusCode, Json};
use dockworker_core::{generate_apko_yaml, plan_from_spec, EngineKind, PackageSpec};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

/// Package / plan request from PackagingWizard or PackageModal
#[derive(Debug, Deserialize)]
pub struct PackageRequest {
    pub agent_name: String,
    #[serde(default = "default_package_type")]
    pub package_type: String,
    #[serde(default = "default_runtime")]
    pub runtime: String,
    #[serde(default)]
    pub engine: Option<EngineKind>,
    #[serde(default)]
    #[allow(dead_code)]
    pub description: Option<String>,
    /// Local build context directory (default `.`).
    #[serde(default)]
    pub source: Option<String>,
    /// Git repository URL for OCI `org.opencontainers.image.source` (not a filesystem path).
    #[serde(default)]
    pub repository_url: Option<String>,
    #[serde(default)]
    pub git_sha: Option<String>,
}

fn default_package_type() -> String {
    "agent".to_string()
}

fn default_runtime() -> String {
    "cargo".to_string()
}

#[derive(Debug, Serialize)]
pub struct ErrorResponse {
    pub error: String,
}

#[derive(Serialize)]
pub struct BuildPlanResponse {
    pub target_name: String,
    pub engine: EngineKind,
    pub image: String,
    pub tag: String,
    pub context: String,
    pub staging_dir: String,
    pub generated_apko: String,
    pub oci_tarball: String,
    pub nix_flake: Option<String>,
    pub nix_output: Option<String>,
    pub nix_artifacts: Vec<ArtifactMapping>,
    pub apko_repositories: Vec<String>,
    pub apko_packages: Vec<String>,
    pub apko_archs: Vec<String>,
    pub apko_artifacts: Vec<ArtifactMapping>,
    pub entrypoint: Vec<String>,
    pub summary_lines: Vec<String>,
    pub layers: Vec<String>,
    pub notes: Vec<String>,
}

#[derive(Serialize)]
pub struct ArtifactMapping {
    pub source: String,
    pub destination: String,
}

#[derive(Serialize)]
pub struct ComplianceStatus {
    pub preview: bool,
    pub warden: ScanStatus,
    pub sbom: SbomStatus,
    pub slsa: SlsaStatus,
}

#[derive(Serialize)]
pub struct SlsaStatus {
    pub enabled: bool,
    pub status: &'static str,
}

#[derive(Serialize)]
pub struct ScanStatus {
    pub enabled: bool,
    pub status: &'static str,
    pub fail_on: String,
    pub findings_high: u32,
    pub findings_critical: u32,
}

#[derive(Serialize)]
pub struct SbomStatus {
    pub enabled: bool,
    pub format: &'static str,
    pub status: &'static str,
}

#[derive(Serialize)]
pub struct PlanResponse {
    pub success: bool,
    pub correlation_id: String,
    pub plan: BuildPlanResponse,
    pub apko_yaml: Option<String>,
    pub image_tag: String,
}

#[derive(Serialize)]
pub struct PackageResponse {
    pub success: bool,
    pub correlation_id: String,
    pub agent_name: String,
    pub image_tag: String,
    pub message: String,
    pub plan: BuildPlanResponse,
    pub apko_yaml: Option<String>,
    pub compliance: ComplianceStatus,
}

type ApiResult<T> = Result<Json<T>, (StatusCode, Json<ErrorResponse>)>;

/// POST /package/plan — dry-run engine resolution for the UI
pub async fn plan_package(Json(req): Json<PackageRequest>) -> ApiResult<PlanResponse> {
    let spec = to_spec(&req)?;
    let plan = plan_from_spec(&spec, Path::new("dockworker.toml"), req.git_sha.as_deref())
        .map_err(plan_error)?;

    let image_tag = plan.image_ref.clone();
    let image_source = resolve_repository_url(&req, &spec);

    let apko_yaml = generate_apko_yaml(&plan, &image_source);
    let plan_response = build_plan_response(&plan);

    Ok(Json(PlanResponse {
        success: true,
        correlation_id: Uuid::new_v4().to_string(),
        plan: plan_response,
        apko_yaml,
        image_tag,
    }))
}

/// POST /package — plan confirmation + compliance preview (no OCI build yet)
pub async fn package_agent(Json(req): Json<PackageRequest>) -> ApiResult<PackageResponse> {
    let correlation_id = Uuid::new_v4().to_string();
    let spec = to_spec(&req)?;
    let plan = plan_from_spec(&spec, Path::new("dockworker.toml"), req.git_sha.as_deref())
        .map_err(plan_error)?;

    let image_tag = plan.image_ref.clone();
    let image_source = resolve_repository_url(&req, &spec);

    tracing::info!(
        correlation_id = %correlation_id,
        agent_name = %req.agent_name,
        runtime = %req.runtime,
        engine = %plan.engine,
        "Packaging plan confirmed (preview — build not executed)"
    );

    let apko_yaml = generate_apko_yaml(&plan, &image_source);
    let plan_response = build_plan_response(&plan);
    let compliance = compliance_preview(plan.engine);

    Ok(Json(PackageResponse {
        success: true,
        correlation_id,
        agent_name: req.agent_name.clone(),
        image_tag: image_tag.clone(),
        message: format!(
            "Plan confirmed for '{}' using {} engine (preview only — run `dockworker build` to produce OCI)",
            req.agent_name, plan.engine
        ),
        plan: plan_response,
        apko_yaml,
        compliance,
    }))
}

fn to_spec(req: &PackageRequest) -> Result<PackageSpec, (StatusCode, Json<ErrorResponse>)> {
    let name = req.agent_name.trim();
    if name.is_empty() {
        return Err(bad_request("agent_name is required"));
    }
    Ok(PackageSpec {
        agent_name: name.to_string(),
        package_type: req.package_type.clone(),
        runtime: req.runtime.clone(),
        engine: req.engine,
        source: req.source.clone(),
        repository_url: req.repository_url.clone(),
        description: req.description.clone(),
    })
}

fn resolve_repository_url(req: &PackageRequest, spec: &PackageSpec) -> String {
    req.repository_url
        .clone()
        .or_else(|| spec.repository_url.clone())
        .unwrap_or_else(|| format!("https://github.com/stevedores-org/{}", spec.slug()))
}

fn plan_error(err: dockworker_core::Error) -> (StatusCode, Json<ErrorResponse>) {
    (
        StatusCode::BAD_REQUEST,
        Json(ErrorResponse {
            error: err.to_string(),
        }),
    )
}

fn bad_request(message: &str) -> (StatusCode, Json<ErrorResponse>) {
    (
        StatusCode::BAD_REQUEST,
        Json(ErrorResponse {
            error: message.to_string(),
        }),
    )
}

fn build_plan_response(plan: &dockworker_core::BuildPlan) -> BuildPlanResponse {
    let layers = plan_layers(plan);
    BuildPlanResponse {
        target_name: plan.target_name.clone(),
        engine: plan.engine,
        image: plan.image.clone(),
        tag: plan.tag.clone(),
        context: plan.context.display().to_string(),
        staging_dir: plan.staging_dir.display().to_string(),
        generated_apko: plan.generated_apko.display().to_string(),
        oci_tarball: plan.oci_tarball.display().to_string(),
        nix_flake: plan.nix_flake.as_ref().map(|p| p.display().to_string()),
        nix_output: plan.nix_output.clone(),
        nix_artifacts: plan
            .nix_artifacts
            .iter()
            .map(|artifact| ArtifactMapping {
                source: artifact.source.clone(),
                destination: artifact.destination.clone(),
            })
            .collect(),
        apko_repositories: plan.apko_repositories.clone(),
        apko_packages: plan.apko_packages.clone(),
        apko_archs: plan.apko_archs.clone(),
        apko_artifacts: plan
            .apko_artifacts
            .iter()
            .map(|artifact| ArtifactMapping {
                source: artifact.source.clone(),
                destination: artifact.destination.clone(),
            })
            .collect(),
        entrypoint: plan.entrypoint.clone(),
        summary_lines: plan.summary_lines(),
        layers,
        notes: plan.notes.clone(),
    }
}

fn plan_layers(plan: &dockworker_core::BuildPlan) -> Vec<String> {
    let mut layers = Vec::new();
    if matches!(plan.engine, EngineKind::Apko | EngineKind::Hybrid) {
        for pkg in &plan.apko_packages {
            layers.push(format!("wolfi:{pkg}"));
        }
    }
    if !plan.nix_artifacts.is_empty() {
        for artifact in &plan.nix_artifacts {
            layers.push(format!("artifact:{}", artifact.source));
        }
    }
    if !plan.apko_artifacts.is_empty() {
        for artifact in &plan.apko_artifacts {
            layers.push(format!("artifact:{}", artifact.source));
        }
    }
    if layers.is_empty() {
        layers.push("runtime-deps".to_string());
        layers.push("application".to_string());
    }
    layers
}

fn compliance_preview(engine: EngineKind) -> ComplianceStatus {
    ComplianceStatus {
        preview: true,
        warden: ScanStatus {
            enabled: true,
            status: "preview",
            fail_on: "high".to_string(),
            findings_high: 0,
            findings_critical: 0,
        },
        sbom: SbomStatus {
            enabled: true,
            format: if matches!(engine, EngineKind::Apko | EngineKind::Hybrid) {
                "spdx"
            } else {
                "nix-sbom"
            },
            status: "pending",
        },
        slsa: SlsaStatus {
            enabled: true,
            status: "pending",
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn plan_returns_hybrid_for_rust() {
        let req = PackageRequest {
            agent_name: "sentiment-analyzer".to_string(),
            package_type: "agent".to_string(),
            runtime: "cargo".to_string(),
            engine: Some(EngineKind::Hybrid),
            description: Some("Reviews PRs".to_string()),
            source: Some(".".to_string()),
            repository_url: Some("https://github.com/stevedores-org/sentiment-analyzer".to_string()),
            git_sha: Some("abc1234".to_string()),
        };

        let Json(resp) = plan_package(Json(req)).await.expect("plan ok");
        assert!(resp.success);
        assert_eq!(resp.plan.engine, EngineKind::Hybrid);
        let yaml = resp.apko_yaml.expect("apko yaml");
        assert!(yaml.contains("ca-certificates-bundle"));
        assert!(yaml.contains("github.com/stevedores-org/sentiment-analyzer"));
    }

    #[tokio::test]
    async fn plan_returns_apko_artifacts_for_bun() {
        let req = PackageRequest {
            agent_name: "web-ui".to_string(),
            package_type: "agent".to_string(),
            runtime: "bun".to_string(),
            engine: Some(EngineKind::Apko),
            description: None,
            source: None,
            repository_url: None,
            git_sha: None,
        };

        let Json(resp) = plan_package(Json(req)).await.expect("plan ok");
        assert_eq!(resp.plan.engine, EngineKind::Apko);
        assert!(!resp.plan.apko_artifacts.is_empty());
        let yaml = resp.apko_yaml.expect("apko yaml");
        assert!(yaml.contains("dockworker-staged@local"));
        assert!(yaml.contains("\"@local .dockworker/packages\""));
    }

    #[tokio::test]
    async fn package_returns_compliance_preview() {
        let req = PackageRequest {
            agent_name: "web-ui".to_string(),
            package_type: "agent".to_string(),
            runtime: "bun".to_string(),
            engine: Some(EngineKind::Apko),
            description: None,
            source: None,
            repository_url: None,
            git_sha: None,
        };

        let Json(resp) = package_agent(Json(req)).await.expect("package ok");
        assert!(resp.success);
        assert!(resp.compliance.preview);
        assert_eq!(resp.compliance.sbom.format, "spdx");
        assert_eq!(resp.compliance.warden.status, "preview");
        assert_eq!(resp.compliance.slsa.status, "pending");
        assert!(resp.message.contains("preview only"));
    }

    #[tokio::test]
    async fn plan_rejects_empty_agent_name() {
        let req = PackageRequest {
            agent_name: "   ".to_string(),
            package_type: "agent".to_string(),
            runtime: "cargo".to_string(),
            engine: Some(EngineKind::Hybrid),
            description: None,
            source: None,
            repository_url: None,
            git_sha: None,
        };

        let result = plan_package(Json(req)).await;
        let Err((status, Json(err))) = result else {
            panic!("expected bad request");
        };
        assert_eq!(status, StatusCode::BAD_REQUEST);
        assert_eq!(err.error, "agent_name is required");
    }
}
