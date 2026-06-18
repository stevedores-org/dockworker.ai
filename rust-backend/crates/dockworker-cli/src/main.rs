//! dockworker CLI - Command line interface for dockworker.ai
//!
//! Usage:
//!   dockworker init          # Initialize dockworker.toml
//!   dockworker build         # Build OCI image
//!   dockworker push          # Push to registry
//!   dockworker validate      # Validate configuration
//!   dockworker detect-gpu    # Detect GPU frameworks

use anyhow::Result;
use clap::{Parser, Subcommand};
use dockworker_core::{
    detect_gpu_frameworks, resolve_git_sha_in, stage_artifacts, stage_nix_output, ApkoEngine,
    DockworkerConfig, EngineKind, EngineRouter, HybridEngine, NixEngine,
};
use std::path::PathBuf;
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};

#[derive(Parser)]
#[command(name = "dockworker")]
#[command(about = "AI agent packaging and OCI container orchestration", long_about = None)]
#[command(version)]
struct Cli {
    #[command(subcommand)]
    command: Commands,

    /// Enable verbose output
    #[arg(short, long, global = true)]
    verbose: bool,
}

#[derive(Subcommand)]
enum Commands {
    /// Initialize a new dockworker.toml configuration
    Init {
        /// Package name
        #[arg(short, long)]
        name: Option<String>,

        /// Runtime (cargo, uv, bun, node)
        #[arg(short, long, default_value = "cargo")]
        runtime: String,

        /// Enable GPU support (NVIDIA CUDA)
        #[arg(long)]
        gpu: bool,
    },

    /// Build OCI image from dockworker.toml
    Build {
        /// Path to dockworker.toml
        #[arg(short, long)]
        config: Option<String>,

        /// Target name (`[[targets]].name`)
        #[arg(short, long)]
        target: Option<String>,

        /// Build engine override
        #[arg(long, value_enum)]
        engine: Option<EngineArg>,

        /// Target environment
        #[arg(short, long, default_value = "production")]
        env: String,

        /// Skip pushing to registry
        #[arg(long)]
        no_push: bool,

        /// Skip [build] install/build commands (artifacts must already exist)
        #[arg(long)]
        skip_build_steps: bool,
    },

    /// Dry-run build plan (engine, paths, tag)
    Plan {
        /// Path to dockworker.toml
        #[arg(short, long)]
        config: Option<String>,

        /// Target name (`[[targets]].name`)
        #[arg(short, long)]
        target: Option<String>,

        /// Target environment (applies `[environments.<env>]` overrides like
        /// `[registry].url`, matching `dockworker build`)
        #[arg(short, long, default_value = "production")]
        env: String,

        /// Output format (text, json)
        #[arg(short, long, default_value = "text")]
        format: String,
    },

    /// Stage artifacts only (hybrid: after nix build; apko: from globs)
    Stage {
        /// Path to dockworker.toml
        #[arg(short, long)]
        config: Option<String>,

        /// Target name (`[[targets]].name`)
        #[arg(short, long)]
        target: Option<String>,

        /// Target environment (applies `[environments.<env>]` overrides like `dockworker build`)
        #[arg(short, long, default_value = "production")]
        env: String,
    },

    /// Push image to registry
    Push {
        /// Image tag to push
        tag: String,

        /// Push to all mirrors
        #[arg(long)]
        all_mirrors: bool,
    },

    /// Validate dockworker.toml configuration
    Validate {
        /// Path to dockworker.toml
        #[arg(short, long)]
        config: Option<String>,
    },

    /// Show current configuration
    Config {
        /// Path to dockworker.toml
        #[arg(short, long)]
        config: Option<String>,

        /// Output format (toml, json)
        #[arg(short, long, default_value = "toml")]
        format: String,
    },

    /// Detect GPU frameworks in project dependencies
    DetectGpu {
        /// Path to scan for GPU frameworks (defaults to current directory)
        #[arg(short, long)]
        path: Option<String>,
    },
}

#[derive(Clone, Copy, Debug, clap::ValueEnum)]
enum EngineArg {
    Nix,
    Apko,
    Hybrid,
    Auto,
}

impl From<EngineArg> for EngineKind {
    fn from(value: EngineArg) -> Self {
        match value {
            EngineArg::Nix => EngineKind::Nix,
            EngineArg::Apko => EngineKind::Apko,
            EngineArg::Hybrid => EngineKind::Hybrid,
            EngineArg::Auto => EngineKind::Auto,
        }
    }
}

#[tokio::main]
async fn main() -> Result<()> {
    let cli = Cli::parse();

    // Initialize tracing
    let filter = if cli.verbose {
        "dockworker=debug,info"
    } else {
        "dockworker=info,warn"
    };

    tracing_subscriber::registry()
        .with(
            tracing_subscriber::EnvFilter::try_from_default_env().unwrap_or_else(|_| filter.into()),
        )
        .with(tracing_subscriber::fmt::layer())
        .init();

    match cli.command {
        Commands::Init { name, runtime, gpu } => cmd_init(name, runtime, gpu).await,
        Commands::Build {
            config,
            target,
            engine,
            env,
            no_push,
            skip_build_steps,
        } => cmd_build(config, target, engine, env, no_push, skip_build_steps).await,
        Commands::Plan {
            config,
            target,
            env,
            format,
        } => cmd_plan(config, target, env, format).await,
        Commands::Stage {
            config,
            target,
            env,
        } => cmd_stage(config, target, env).await,
        Commands::Push { tag, all_mirrors } => cmd_push(tag, all_mirrors).await,
        Commands::Validate { config } => cmd_validate(config).await,
        Commands::Config { config, format } => cmd_config(config, format).await,
        Commands::DetectGpu { path } => cmd_detect_gpu(path).await,
    }
}

async fn cmd_init(name: Option<String>, runtime: String, gpu: bool) -> Result<()> {
    // Validate and sanitize inputs to prevent TOML injection
    let name = name.unwrap_or_else(|| {
        std::env::current_dir()
            .ok()
            .and_then(|p| p.file_name().map(|n| n.to_string_lossy().to_string()))
            .unwrap_or_else(|| "my-agent".to_string())
    });

    // Validate name: only allow alphanumeric, hyphens, underscores, and dots
    // This prevents TOML injection attacks via malicious project names
    if !name
        .chars()
        .all(|c| c.is_alphanumeric() || c == '-' || c == '_' || c == '.')
    {
        anyhow::bail!(
            "Invalid project name '{}'. Only alphanumeric characters, hyphens, underscores, and dots are allowed.",
            name
        );
    }

    // Limit name length to prevent buffer-related issues
    if name.len() > 100 {
        anyhow::bail!("Project name too long (max 100 characters)");
    }

    // Validate runtime against whitelist
    let valid_runtimes = ["cargo", "uv", "bun", "node"];
    if !valid_runtimes.contains(&runtime.as_str()) {
        anyhow::bail!(
            "Invalid runtime '{}'. Valid options: {}",
            runtime,
            valid_runtimes.join(", ")
        );
    }

    // Generate base image
    let base_image = if gpu {
        "nvcr.io/nvidia/cuda:12.4.1-runtime-ubuntu22.04"
    } else {
        "cgr.dev/chainguard/static:latest"
    };

    // Generate GPU section
    let gpu_section = if gpu {
        r#"
[oci.gpu]
required = true
vendor = "nvidia"
cuda_version = "12.4"
runtime = "runtime"
count = 1
"#
    } else {
        ""
    };

    // With validated inputs, string interpolation is safe
    let config = format!(
        r#"[package]
name = "{name}"
version = "0.1.0"
description = "AI agent powered by dockworker.ai"
runtime = "{runtime}"

[oci]
spec = "1.0"
builder = "nix"
base = "{base_image}"

[oci.config]
user = "nonroot:nonroot"
workdir = "/app"
entrypoint = ["/app/{name}"]
expose = ["8080/tcp"]

[oci.config.env]
PORT = "8080"
RUST_LOG = "info"

[oci.healthcheck]
test = ["CMD", "curl", "-f", "http://localhost:8080/healthz"]
interval = "30s"
timeout = "5s"
retries = 3

[oci.security]
user = 65532
read_only_rootfs = true
no_new_privileges = true
drop_capabilities = ["ALL"]
{gpu_section}
[registry]
url = "ghcr.io/stevedores-org/dockworker"
tag_pattern = "{{{{version}}}}-{{{{git_sha_short}}}}"
tags = ["latest"]

[deploy]
targets = ["kubernetes"]
namespace = "default"
replicas = 2

[environments.dev]
replicas = 1
namespace = "dev"

[environments.production]
replicas = 3
"#
    );

    std::fs::write("dockworker.toml", config)?;
    tracing::info!("Created dockworker.toml for '{}'", name);
    println!("Created dockworker.toml");
    if gpu {
        println!("  GPU support: ENABLED (NVIDIA CUDA 12.4)");
    }
    println!("\nNext steps:");
    println!("  1. Edit dockworker.toml to customize your configuration");
    println!("  2. Run `dockworker validate` to check configuration");
    println!("  3. Run `dockworker build` to create OCI image");

    Ok(())
}

async fn cmd_build(
    config_path: Option<String>,
    target: Option<String>,
    engine_override: Option<EngineArg>,
    env: String,
    no_push: bool,
    skip_build_steps: bool,
) -> Result<()> {
    let (config, config_file) = load_config_with_path(config_path)?;
    let mut effective = config.for_environment(&env);

    if let Some(engine) = engine_override.map(EngineKind::from) {
        effective.engine = Some(engine);
        for t in &mut effective.targets {
            if target.as_deref().is_none_or(|name| t.name == name) {
                t.engine = Some(engine);
            }
        }
    }

    let git_sha = resolve_git_sha_in(config_file.parent());
    let router = EngineRouter::new(&effective, &config_file);
    let plan = router.plan(target.as_deref(), git_sha.as_deref())?;

    tracing::info!(
        name = %plan.target_name,
        engine = %plan.engine,
        environment = %env,
        "Building OCI image"
    );

    println!("Building {} ({})", plan.image, plan.tag);
    println!("  Target: {}", plan.target_name);
    println!("  Engine: {}", plan.engine);
    println!("  Image ref: {}", plan.image_ref);
    println!("  Environment: {}", env);

    match plan.engine {
        EngineKind::Nix => {
            let out_link = NixEngine::build(&plan)?;
            println!("\nNix build complete");
            println!("  Out link: {}", out_link.display());
        }
        EngineKind::Apko => {
            let result = ApkoEngine::new(&effective).build(&plan, skip_build_steps)?;
            println!("\nAPKO build complete");
            println!("  OCI tarball: {}", result.oci_tarball.display());
            println!("  APKO config: {}", result.apko_config.display());
            if let Some(sbom) = result.sbom {
                println!("  SBOM: {}", sbom.display());
            }
        }
        EngineKind::Hybrid => {
            let result = HybridEngine::new(&effective).build(&plan)?;
            println!("\nHybrid build complete");
            println!("  OCI tarball: {}", result.oci_tarball.display());
            println!("  APKO config: {}", result.apko_config.display());
            if let Some(sbom) = result.sbom {
                println!("  SBOM: {}", sbom.display());
            }
        }
        EngineKind::Auto => unreachable!("router must resolve auto"),
    }

    if !no_push {
        println!("\nWould push to: {}", plan.image_ref);
    }

    Ok(())
}

async fn cmd_plan(
    config_path: Option<String>,
    target: Option<String>,
    env: String,
    format: String,
) -> Result<()> {
    let (config, config_file) = load_config_with_path(config_path)?;
    // Apply env overrides so `dockworker plan --env prod` reflects the same
    // resolved config that `dockworker build --env prod` will run against.
    let effective = config.for_environment(&env);
    let router = EngineRouter::new(&effective, &config_file);
    let git_sha = resolve_git_sha_in(config_file.parent());
    let plan = router.plan(target.as_deref(), git_sha.as_deref())?;

    match format.as_str() {
        "json" => println!("{}", serde_json::to_string_pretty(&plan)?),
        _ => {
            println!("Build plan for dockworker.ai\n");
            for line in plan.summary_lines() {
                println!("  {line}");
            }
        }
    }

    Ok(())
}

async fn cmd_stage(config_path: Option<String>, target: Option<String>, env: String) -> Result<()> {
    let (config, config_file) = load_config_with_path(config_path)?;
    let effective = config.for_environment(&env);
    let git_sha = resolve_git_sha_in(config_file.parent());
    let router = EngineRouter::new(&effective, &config_file);
    let plan = router.plan(target.as_deref(), git_sha.as_deref())?;

    match plan.engine {
        EngineKind::Hybrid => {
            let nix_out = NixEngine::build(&plan)?;
            let nix_paths: Vec<String> = plan
                .nix_artifacts
                .iter()
                .map(|artifact| artifact.source.clone())
                .collect();
            let staged =
                stage_nix_output(&nix_out, &nix_paths, &plan.entrypoint, &plan.staging_dir)?;
            println!("Staged {} file(s) from Nix output", staged.len());
            println!("  Nix out-link: {}", nix_out.display());
            println!("  Staging dir: {}", plan.staging_dir.display());
        }
        EngineKind::Apko => {
            let patterns: Vec<String> = plan
                .apko_artifacts
                .iter()
                .map(|artifact| artifact.source.clone())
                .collect();
            let staged = stage_artifacts(
                &plan.context,
                &patterns,
                &plan.staging_dir,
                &effective.build.output.exclude,
            )?;
            println!("Staged {} file(s) for APKO", staged.len());
            println!("  Staging dir: {}", plan.staging_dir.display());
        }
        other => {
            anyhow::bail!("`dockworker stage` supports apko/hybrid engines, not {other}");
        }
    }

    Ok(())
}

async fn cmd_push(tag: String, all_mirrors: bool) -> Result<()> {
    let config = DockworkerConfig::discover()?.ok_or_else(|| {
        anyhow::anyhow!("No dockworker.toml found in current or parent directories")
    })?;

    println!("Pushing {}", tag);

    if let Some(ref url) = config.registry.url {
        println!("  Primary: {}", url);
    }

    if all_mirrors {
        for mirror in &config.registry.mirrors {
            println!("  Mirror: {} ({})", mirror.name, mirror.url);
        }
    }

    // TODO: Implement actual push
    println!("\n[TODO] Push not yet implemented");

    Ok(())
}

async fn cmd_validate(config_path: Option<String>) -> Result<()> {
    let (config, config_file) = load_config_with_path(config_path)?;

    println!("Validating dockworker.toml...\n");

    let mut errors: Vec<String> = Vec::new();
    let mut warnings: Vec<String> = Vec::new();
    let mut infos: Vec<String> = Vec::new();

    // Check package / id
    if config.package.name.is_empty() && config.id.is_none() {
        errors.push("id or package.name is required".to_string());
    }

    if config.targets.is_empty() {
        errors.push("no [[targets]] defined after normalization".to_string());
    }

    for target in &config.targets {
        if target.name.is_empty() {
            errors.push("targets[].name is required".to_string());
        }
        if target.image.is_empty() {
            errors.push("targets[].image is required".to_string());
        }
    }

    // Check OCI config
    if config.oci.config.entrypoint.is_empty() {
        warnings.push("oci.config.entrypoint is not set".to_string());
    }

    if config.oci.config.expose.is_empty() {
        warnings.push("oci.config.expose is empty - no ports exposed".to_string());
    }

    // Engine plan dry-run
    let router = EngineRouter::new(&config, &config_file);
    match router.plan(None, None) {
        Ok(plan) => infos.push(format!("resolved engine: {}", plan.engine)),
        Err(_err) if config.targets.len() > 1 => {
            warnings.push("multiple targets — pass --target to plan a specific build".to_string());
            infos.push(format!("targets: {}", config.targets.len()));
        }
        Err(err) => errors.push(err.to_string()),
    }

    // Check registry
    if config.registry.url.is_none() {
        warnings.push("registry.url is not set - cannot push images".to_string());
    }

    // Check security
    if !config.oci.security.no_new_privileges {
        warnings.push("oci.security.no_new_privileges should be true".to_string());
    }

    if config.oci.security.drop_capabilities.is_empty() {
        warnings.push("oci.security.drop_capabilities is empty".to_string());
    }

    // Check GPU configuration
    if config.oci.gpu.is_enabled() {
        // Verify base image is a CUDA image
        if let Some(ref base) = config.oci.base {
            if !base.contains("cuda") && !base.contains("nvidia") {
                warnings.push(
                    "oci.gpu.required=true but oci.base does not appear to be a CUDA image"
                        .to_string(),
                );
            } else {
                infos.push(format!(
                    "GPU enabled: using CUDA {} ({})",
                    config.oci.gpu.cuda_version, config.oci.gpu.runtime
                ));
            }
        }

        // Warn if GPU count > 0 but no k8s GPU resources
        if config.oci.gpu.count > 0
            && !config.deploy.targets.is_empty()
            && config.deploy.targets.contains(&"kubernetes".to_string())
        {
            infos.push(format!(
                "GPU: {} device(s) - ensure k8s GPU overlay is applied",
                config.oci.gpu.count
            ));
        }
    }

    // Report results
    if errors.is_empty() && warnings.is_empty() {
        println!("Configuration is valid!");
    } else {
        for error in &errors {
            println!("ERROR: {}", error);
        }
        for warning in &warnings {
            println!("WARNING: {}", warning);
        }

        if !errors.is_empty() {
            anyhow::bail!("Validation failed with {} error(s)", errors.len());
        }
    }

    for info in &infos {
        println!("INFO: {}", info);
    }

    println!(
        "\nPackage: {} v{}",
        config.manifest_id(),
        config.package.version
    );
    println!("Runtime: {}", config.package.runtime);
    if let Some(engine) = config.engine {
        println!("Default engine: {}", engine);
    }
    println!("Builder (legacy): {}", config.oci.builder);
    if config.oci.gpu.is_enabled() {
        println!("GPU: ENABLED");
    }

    Ok(())
}

async fn cmd_config(config_path: Option<String>, format: String) -> Result<()> {
    let config = load_config(config_path)?;

    match format.as_str() {
        "json" => {
            println!("{}", serde_json::to_string_pretty(&config)?);
        }
        _ => {
            println!("{}", toml::to_string_pretty(&config)?);
        }
    }

    Ok(())
}

async fn cmd_detect_gpu(path: Option<String>) -> Result<()> {
    let scan_path = path.unwrap_or_else(|| ".".to_string());

    println!("Scanning {} for GPU frameworks...\n", scan_path);

    let result = detect_gpu_frameworks(&scan_path)?;

    if result.detected {
        println!("GPU frameworks detected!");
        println!("\nDetected frameworks:");
        for framework in &result.frameworks {
            println!("  • {}", framework);
        }
        println!("\nRecommended configuration:");
        println!("[oci.gpu]");
        println!("required = true");
        println!("vendor = \"nvidia\"");
        println!("cuda_version = \"{}\"", result.recommended_cuda);
        println!("runtime = \"runtime\"  # or 'devel' for training");
        println!("count = 1");
    } else {
        println!("No GPU frameworks detected.");
        println!("\nSupported GPU frameworks:");
        println!("\nPython:");
        println!("  • PyTorch (torch)");
        println!("  • TensorFlow");
        println!("  • Hugging Face Transformers");
        println!("  • vLLM");
        println!("  • JAX with CUDA");
        println!("  • ONNX Runtime GPU");
        println!("\nRust:");
        println!("  • tch (PyTorch bindings)");
        println!("  • Candle");
        println!("  • cudarc");
        println!("  • CUST");
        println!("\nJavaScript:");
        println!("  • TensorFlow.js GPU");
        println!("  • ONNX Runtime Node");
    }

    Ok(())
}

fn load_config(path: Option<String>) -> Result<DockworkerConfig> {
    load_config_with_path(path).map(|(config, _)| config)
}

fn load_config_with_path(path: Option<String>) -> Result<(DockworkerConfig, PathBuf)> {
    match path {
        Some(p) => {
            let path = PathBuf::from(&p);
            DockworkerConfig::from_file(&path)
                .map(|config| (config, path))
                .map_err(|e| anyhow::anyhow!("{}", e))
        }
        None => {
            let mut current = std::env::current_dir()?;
            loop {
                let config_path = current.join("dockworker.toml");
                if config_path.exists() {
                    return DockworkerConfig::from_file(&config_path)
                        .map(|config| (config, config_path))
                        .map_err(|e| anyhow::anyhow!("{}", e));
                }
                if !current.pop() {
                    break;
                }
            }
            anyhow::bail!("No dockworker.toml found in current or parent directories")
        }
    }
}
