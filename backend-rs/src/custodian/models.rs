use serde::{Deserialize, Serialize};

/// Configuration for the Custodian Agent.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CustodianConfig {
    /// Maximum age in days before a branch is considered stale.
    pub max_age_days: i64,
    /// Glob patterns for branches to exclude from purging.
    pub exclude_patterns: Vec<String>,
    /// If true, no branches will actually be deleted.
    pub dry_run: bool,
}

impl Default for CustodianConfig {
    fn default() -> Self {
        Self {
            max_age_days: 90,
            exclude_patterns: vec![
                "main".to_string(),
                "develop".to_string(),
                "release/*".to_string(),
            ],
            dry_run: true,
        }
    }
}

/// Information about a repository branch.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BranchInfo {
    pub name: String,
    pub last_commit_date: String,
    pub is_merged: bool,
    pub age_days: i64,
    pub is_protected: bool,
}

/// Result of a branch purge operation.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PurgeResult {
    pub analyzed: usize,
    pub deleted: Vec<String>,
    pub skipped: Vec<String>,
    pub errors: Vec<String>,
    pub dry_run: bool,
}

/// Request body for the analyze endpoint.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AnalyzeRequest {
    pub owner: String,
    pub repo: String,
}

/// Request body for the purge endpoint.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PurgeRequest {
    pub owner: String,
    pub repo: String,
    pub branches: Vec<String>,
    #[serde(default = "default_true")]
    pub dry_run: bool,
}

fn default_true() -> bool {
    true
}

impl CustodianConfig {
    /// Check if a branch name matches any exclude pattern.
    pub fn should_exclude(&self, branch_name: &str) -> bool {
        for pattern in &self.exclude_patterns {
            if pattern.ends_with('*') {
                let prefix = &pattern[..pattern.len() - 1];
                if branch_name.starts_with(prefix) {
                    return true;
                }
            } else if branch_name == pattern {
                return true;
            }
        }
        false
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_config_defaults() {
        let config = CustodianConfig::default();
        assert_eq!(config.max_age_days, 90);
        assert!(config.dry_run);
        assert!(config.exclude_patterns.contains(&"main".to_string()));
        assert!(config.exclude_patterns.contains(&"develop".to_string()));
        assert!(config.exclude_patterns.contains(&"release/*".to_string()));
    }

    #[test]
    fn test_branch_info_serialization() {
        let info = BranchInfo {
            name: "feature/test".to_string(),
            last_commit_date: "2025-01-01T00:00:00Z".to_string(),
            is_merged: false,
            age_days: 30,
            is_protected: false,
        };

        let json = serde_json::to_string(&info).unwrap();
        let deserialized: BranchInfo = serde_json::from_str(&json).unwrap();

        assert_eq!(deserialized.name, "feature/test");
        assert_eq!(deserialized.age_days, 30);
        assert!(!deserialized.is_merged);
        assert!(!deserialized.is_protected);
    }

    #[test]
    fn test_purge_result_dry_run() {
        let result = PurgeResult {
            analyzed: 5,
            deleted: vec![],
            skipped: vec![
                "main".to_string(),
                "develop".to_string(),
                "feature/active".to_string(),
            ],
            errors: vec![],
            dry_run: true,
        };

        assert!(result.dry_run);
        assert!(result.deleted.is_empty());
        assert_eq!(result.skipped.len(), 3);
    }

    #[test]
    fn test_exclude_patterns_match() {
        let config = CustodianConfig {
            max_age_days: 90,
            exclude_patterns: vec!["release/*".to_string()],
            dry_run: true,
        };

        assert!(config.should_exclude("release/v1.0"));
        assert!(config.should_exclude("release/v2.0-rc1"));
        assert!(!config.should_exclude("feature/something"));
    }

    #[test]
    fn test_exclude_patterns_main_develop() {
        let config = CustodianConfig::default();

        assert!(config.should_exclude("main"));
        assert!(config.should_exclude("develop"));
        assert!(!config.should_exclude("feature/my-branch"));
        assert!(!config.should_exclude("hotfix/urgent"));
    }

    #[test]
    fn test_analyze_request_serialization() {
        let req = AnalyzeRequest {
            owner: "stevedores-org".to_string(),
            repo: "dockworker.ai".to_string(),
        };

        let json = serde_json::to_string(&req).unwrap();
        let deserialized: AnalyzeRequest = serde_json::from_str(&json).unwrap();
        assert_eq!(deserialized.owner, "stevedores-org");
        assert_eq!(deserialized.repo, "dockworker.ai");
    }

    #[test]
    fn test_purge_request_dry_run_defaults_to_true() {
        let json = r#"{"owner":"stevedores-org","repo":"test","branches":["old-branch"]}"#;
        let req: PurgeRequest = serde_json::from_str(json).unwrap();
        assert!(req.dry_run); // safe default: dry_run=true when omitted
    }

    #[test]
    fn test_purge_request_explicit_dry_run_false() {
        let json = r#"{"owner":"stevedores-org","repo":"test","branches":["old"],"dry_run":false}"#;
        let req: PurgeRequest = serde_json::from_str(json).unwrap();
        assert!(!req.dry_run);
    }
}
