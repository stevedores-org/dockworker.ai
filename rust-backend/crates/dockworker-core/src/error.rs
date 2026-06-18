//! Error types for dockworker-core

use thiserror::Error;

/// Result type alias using dockworker Error
pub type Result<T> = std::result::Result<T, Error>;

/// Dockworker error types
#[derive(Error, Debug)]
pub enum Error {
    #[error("Configuration error: {0}")]
    Config(String),

    #[error("TOML parsing error: {0}")]
    TomlParse(#[from] toml::de::Error),

    #[error("JSON error: {0}")]
    Json(#[from] serde_json::Error),

    #[error("IO error: {0}")]
    Io(#[from] std::io::Error),

    #[error("Validation error: {0}")]
    Validation(String),

    #[error("Docker error: {0}")]
    Docker(String),

    #[error("Registry error: {0}")]
    Registry(String),

    #[error("GitHub error: {0}")]
    GitHub(String),

    #[error("Not found: {0}")]
    NotFound(String),

    #[error("APKO error: {0}")]
    Apko(String),

    #[error("Build error: {0}")]
    Build(String),
}
