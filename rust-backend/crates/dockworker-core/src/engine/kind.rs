//! Supported OCI build engines.

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum EngineKind {
    Nix,
    Apko,
    Hybrid,
    Auto,
}

impl EngineKind {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Nix => "nix",
            Self::Apko => "apko",
            Self::Hybrid => "hybrid",
            Self::Auto => "auto",
        }
    }
}

impl std::fmt::Display for EngineKind {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(self.as_str())
    }
}
