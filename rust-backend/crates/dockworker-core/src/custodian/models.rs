//! Data models for the Custodian Agent

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

/// Configuration for the Custodian Agent
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CustodianConfig {
    /// Maximum age in days before a branch is considered stale
    #[serde(default = "default_max_age_days")]
    pub max_age_days: u32,

    /// Branch patterns to protect (glob patterns)
    #[serde(default = "default_protected_patterns")]
    pub protected_patterns: Vec<String>,

    /// Whether to actually delete branches or just report
    #[serde(default)]
    pub dry_run: bool,

    /// Whether to delete merged branches regardless of age
    #[serde(default = "default_true")]
    pub purge_merged: bool,

    /// GitHub repositories to manage (owner/repo format)
    #[serde(default)]
    pub repositories: Vec<String>,
}

fn default_max_age_days() -> u32 {
    90
}

fn default_protected_patterns() -> Vec<String> {
    vec![
        "main".to_string(),
        "master".to_string(),
        "develop".to_string(),
        "release/*".to_string(),
        "hotfix/*".to_string(),
    ]
}

fn default_true() -> bool {
    true
}

impl Default for CustodianConfig {
    fn default() -> Self {
        Self {
            max_age_days: default_max_age_days(),
            protected_patterns: default_protected_patterns(),
            dry_run: false,
            purge_merged: true,
            repositories: Vec::new(),
        }
    }
}

/// Information about a Git branch
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BranchInfo {
    /// Branch name
    pub name: String,

    /// SHA of the last commit
    pub sha: String,

    /// Date of the last commit
    pub last_commit_date: DateTime<Utc>,

    /// Author of the last commit
    pub last_commit_author: String,

    /// Whether this branch has been merged into the default branch
    pub is_merged: bool,

    /// Whether this branch is protected by patterns
    pub is_protected: bool,

    /// Age in days since last commit
    pub age_days: u32,
}

impl BranchInfo {
    /// Check if this branch is stale based on max age
    pub fn is_stale(&self, max_age_days: u32) -> bool {
        self.age_days > max_age_days
    }

    /// Check if this branch should be purged
    pub fn should_purge(&self, config: &CustodianConfig) -> bool {
        if self.is_protected {
            return false;
        }

        // Purge if merged and config allows
        if self.is_merged && config.purge_merged {
            return true;
        }

        // Purge if stale
        self.is_stale(config.max_age_days)
    }
}

/// Result of a purge operation on a single repository
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PurgeResult {
    /// Repository name (owner/repo)
    pub repository: String,

    /// Correlation ID for tracing
    pub correlation_id: String,

    /// Total branches analyzed
    pub total_branches: u32,

    /// Branches that were purged
    pub purged_branches: Vec<String>,

    /// Branches that were skipped (protected or not stale)
    pub skipped_branches: Vec<String>,

    /// Errors encountered during purge
    pub errors: Vec<PurgeError>,

    /// Whether this was a dry run
    pub dry_run: bool,

    /// Timestamp of the operation
    pub timestamp: DateTime<Utc>,
}

/// Error during branch purge
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PurgeError {
    /// Branch that failed
    pub branch: String,

    /// Error message
    pub message: String,
}

impl PurgeResult {
    /// Create a new PurgeResult
    pub fn new(
        repository: impl Into<String>,
        correlation_id: impl Into<String>,
        dry_run: bool,
    ) -> Self {
        Self {
            repository: repository.into(),
            correlation_id: correlation_id.into(),
            total_branches: 0,
            purged_branches: Vec::new(),
            skipped_branches: Vec::new(),
            errors: Vec::new(),
            dry_run,
            timestamp: Utc::now(),
        }
    }

    /// Check if the operation was successful (no errors)
    pub fn is_success(&self) -> bool {
        self.errors.is_empty()
    }

    /// Get count of purged branches
    pub fn purged_count(&self) -> usize {
        self.purged_branches.len()
    }
}

/// Aggregated statistics across multiple repositories
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct PurgeStats {
    /// Total repositories processed
    pub repositories_processed: u32,

    /// Total branches analyzed
    pub total_branches: u32,

    /// Total branches purged
    pub total_purged: u32,

    /// Total branches skipped
    pub total_skipped: u32,

    /// Total errors
    pub total_errors: u32,

    /// Results per repository
    pub results: Vec<PurgeResult>,
}

impl PurgeStats {
    /// Add a result to the stats
    pub fn add_result(&mut self, result: PurgeResult) {
        self.repositories_processed += 1;
        self.total_branches += result.total_branches;
        self.total_purged += result.purged_branches.len() as u32;
        self.total_skipped += result.skipped_branches.len() as u32;
        self.total_errors += result.errors.len() as u32;
        self.results.push(result);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_branch_is_stale() {
        let branch = BranchInfo {
            name: "feature/old".to_string(),
            sha: "abc123".to_string(),
            last_commit_date: Utc::now() - chrono::Duration::days(100),
            last_commit_author: "test".to_string(),
            is_merged: false,
            is_protected: false,
            age_days: 100,
        };

        assert!(branch.is_stale(90));
        assert!(!branch.is_stale(120));
    }

    #[test]
    fn test_branch_should_purge() {
        let config = CustodianConfig::default();

        // Protected branch should not be purged
        let protected = BranchInfo {
            name: "main".to_string(),
            sha: "abc123".to_string(),
            last_commit_date: Utc::now(),
            last_commit_author: "test".to_string(),
            is_merged: false,
            is_protected: true,
            age_days: 0,
        };
        assert!(!protected.should_purge(&config));

        // Merged branch should be purged
        let merged = BranchInfo {
            name: "feature/done".to_string(),
            sha: "abc123".to_string(),
            last_commit_date: Utc::now(),
            last_commit_author: "test".to_string(),
            is_merged: true,
            is_protected: false,
            age_days: 5,
        };
        assert!(merged.should_purge(&config));

        // Stale branch should be purged
        let stale = BranchInfo {
            name: "feature/abandoned".to_string(),
            sha: "abc123".to_string(),
            last_commit_date: Utc::now() - chrono::Duration::days(100),
            last_commit_author: "test".to_string(),
            is_merged: false,
            is_protected: false,
            age_days: 100,
        };
        assert!(stale.should_purge(&config));
    }
}
