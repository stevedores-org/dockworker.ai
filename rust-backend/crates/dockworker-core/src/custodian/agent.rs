//! Custodian Agent implementation with GitHub API integration

use crate::custodian::models::*;
use crate::{Error, Result};
use chrono::{DateTime, Duration, Utc};
use jsonwebtoken::{encode, Algorithm, EncodingKey, Header};
use octocrab::Octocrab;
use once_cell::sync::Lazy;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tracing::{debug, info, warn};

/// Shared reqwest client for GitHub API calls (reused across requests)
static HTTP_CLIENT: Lazy<reqwest::Client> = Lazy::new(|| {
    reqwest::Client::builder()
        .user_agent("dockworker-ai")
        .build()
        .expect("Failed to create HTTP client")
});

/// GitHub App credentials for authentication
#[derive(Clone)]
pub struct GitHubAppCredentials {
    /// GitHub App ID (e.g., 2665041)
    pub app_id: u64,
    /// Installation ID for the org/repo (e.g., 104427264)
    pub installation_id: u64,
    /// Private key in PEM format
    pub private_key: String,
}

impl GitHubAppCredentials {
    /// Create new GitHub App credentials
    pub fn new(app_id: u64, installation_id: u64, private_key: impl Into<String>) -> Self {
        Self {
            app_id,
            installation_id,
            private_key: private_key.into(),
        }
    }

    /// Load credentials from environment variables
    /// Expects: GITHUB_APP_ID, GITHUB_INSTALLATION_ID, GITHUB_APP_PRIVATE_KEY
    pub fn from_env() -> Option<Self> {
        let app_id = std::env::var("GITHUB_APP_ID").ok()?.parse().ok()?;
        let installation_id = std::env::var("GITHUB_INSTALLATION_ID").ok()?.parse().ok()?;
        let private_key = std::env::var("GITHUB_APP_PRIVATE_KEY").ok()?;
        Some(Self::new(app_id, installation_id, private_key))
    }

    /// Load private key from a file path (useful for local development)
    pub fn with_private_key_file(app_id: u64, installation_id: u64, path: &str) -> Result<Self> {
        let private_key = std::fs::read_to_string(path)
            .map_err(|e| Error::Config(format!("Failed to read private key file: {}", e)))?;
        Ok(Self::new(app_id, installation_id, private_key))
    }
}

/// JWT claims for GitHub App authentication
#[derive(Debug, Serialize, Deserialize)]
struct GitHubAppClaims {
    /// Issued at time
    iat: i64,
    /// Expiration time (max 10 minutes)
    exp: i64,
    /// Issuer (the App ID)
    iss: String,
}

/// Response from GitHub installation access token endpoint
#[derive(Debug, Deserialize)]
struct InstallationToken {
    token: String,
    expires_at: String,
}

/// Rate limit information from GitHub API
#[derive(Debug, Clone, Default)]
pub struct RateLimitInfo {
    /// Remaining requests in the current window
    pub remaining: u32,
    /// Total limit for the window
    pub limit: u32,
    /// Unix timestamp when the rate limit resets
    pub reset_at: i64,
}

impl RateLimitInfo {
    /// Check if we're close to the rate limit (< 10% remaining)
    pub fn is_low(&self) -> bool {
        self.limit > 0 && self.remaining < self.limit / 10
    }

    /// Get seconds until rate limit resets
    pub fn seconds_until_reset(&self) -> i64 {
        (self.reset_at - Utc::now().timestamp()).max(0)
    }
}

/// Custodian Agent for autonomous Git hygiene
///
/// This agent connects to GitHub and manages repository health by
/// identifying and purging stale or merged branches.
pub struct CustodianAgent {
    config: CustodianConfig,
    octocrab: Option<Arc<Octocrab>>,
    /// Cached GitHub App credentials for token refresh
    app_credentials: Option<GitHubAppCredentials>,
    /// Token expiration time (for GitHub App tokens)
    token_expires_at: Option<DateTime<Utc>>,
    /// Current rate limit info
    rate_limit: RateLimitInfo,
}

impl CustodianAgent {
    /// Create a new CustodianAgent with the given configuration
    pub fn new(config: CustodianConfig) -> Self {
        Self {
            config,
            octocrab: None,
            app_credentials: None,
            token_expires_at: None,
            rate_limit: RateLimitInfo::default(),
        }
    }

    /// Create with default configuration
    pub fn with_defaults() -> Self {
        Self::new(CustodianConfig::default())
    }

    /// Set the GitHub token for API access
    pub fn with_token(mut self, token: impl Into<String>) -> Self {
        let token = token.into();
        match Octocrab::builder().personal_token(token).build() {
            Ok(client) => self.octocrab = Some(Arc::new(client)),
            Err(e) => {
                warn!(error = %e, "Failed to create GitHub client");
            }
        }
        self
    }

    /// Load token from environment variable
    pub fn with_env_token(self) -> Self {
        match std::env::var("GITHUB_TOKEN") {
            Ok(token) => self.with_token(token),
            Err(_) => {
                debug!("GITHUB_TOKEN not set, using unauthenticated client");
                self
            }
        }
    }

    /// Authenticate using a GitHub App (recommended for automation)
    ///
    /// This uses the GitHub App's private key to generate a JWT,
    /// then exchanges it for an installation access token.
    pub async fn with_github_app(mut self, credentials: GitHubAppCredentials) -> Result<Self> {
        let (token, expires_at) = Self::get_installation_token_with_expiry(&credentials).await?;
        match Octocrab::builder().personal_token(token).build() {
            Ok(client) => {
                info!(
                    app_id = credentials.app_id,
                    installation_id = credentials.installation_id,
                    "Authenticated via GitHub App"
                );
                self.octocrab = Some(Arc::new(client));
                self.app_credentials = Some(credentials);
                self.token_expires_at = Some(expires_at);
            }
            Err(e) => {
                return Err(Error::GitHub(format!(
                    "Failed to create GitHub client with app token: {}",
                    e
                )));
            }
        }
        Ok(self)
    }

    /// Check if the token is expired or about to expire (within 5 minutes)
    pub fn token_needs_refresh(&self) -> bool {
        match self.token_expires_at {
            Some(expires_at) => {
                let buffer = Duration::minutes(5);
                Utc::now() + buffer >= expires_at
            }
            None => false, // Personal tokens don't expire
        }
    }

    /// Refresh the installation token if using GitHub App auth
    pub async fn refresh_token_if_needed(&mut self) -> Result<()> {
        if !self.token_needs_refresh() {
            return Ok(());
        }

        let credentials = match &self.app_credentials {
            Some(creds) => creds.clone(),
            None => return Ok(()), // Not using GitHub App, nothing to refresh
        };

        info!("Refreshing GitHub App installation token");
        let (token, expires_at) = Self::get_installation_token_with_expiry(&credentials).await?;

        match Octocrab::builder().personal_token(token).build() {
            Ok(client) => {
                self.octocrab = Some(Arc::new(client));
                self.token_expires_at = Some(expires_at);
                info!("Token refreshed successfully");
                Ok(())
            }
            Err(e) => Err(Error::GitHub(format!(
                "Failed to create GitHub client with refreshed token: {}",
                e
            ))),
        }
    }

    /// Get current rate limit info
    pub fn rate_limit(&self) -> &RateLimitInfo {
        &self.rate_limit
    }

    /// Check if we should pause due to rate limiting
    pub fn should_pause_for_rate_limit(&self) -> bool {
        self.rate_limit.is_low()
    }

    /// Load GitHub App credentials from environment and authenticate
    ///
    /// Looks for: GITHUB_APP_ID, GITHUB_INSTALLATION_ID, GITHUB_APP_PRIVATE_KEY
    /// Falls back to GITHUB_TOKEN if App credentials not found
    pub async fn with_env_auth(mut self) -> Self {
        // Try GitHub App first
        if let Some(credentials) = GitHubAppCredentials::from_env() {
            match Self::get_installation_token_with_expiry(&credentials).await {
                Ok((token, expires_at)) => {
                    match Octocrab::builder().personal_token(token).build() {
                        Ok(client) => {
                            info!(
                                app_id = credentials.app_id,
                                installation_id = credentials.installation_id,
                                "Authenticated via GitHub App"
                            );
                            self.octocrab = Some(Arc::new(client));
                            self.app_credentials = Some(credentials);
                            self.token_expires_at = Some(expires_at);
                            return self;
                        }
                        Err(e) => {
                            warn!(error = %e, "Failed to create GitHub client with app token");
                        }
                    }
                }
                Err(e) => {
                    warn!(error = %e, "Failed to get GitHub App installation token, falling back to token");
                }
            }
        }

        // Fall back to personal token
        self.with_env_token()
    }

    /// Generate a JWT for GitHub App authentication
    fn generate_app_jwt(credentials: &GitHubAppCredentials) -> Result<String> {
        let now = Utc::now();
        // JWT valid for 10 minutes (GitHub's max)
        let exp = now + Duration::minutes(10);

        let claims = GitHubAppClaims {
            iat: now.timestamp(),
            exp: exp.timestamp(),
            iss: credentials.app_id.to_string(),
        };

        let header = Header::new(Algorithm::RS256);
        let key = EncodingKey::from_rsa_pem(credentials.private_key.as_bytes())
            .map_err(|e| Error::Config(format!("Invalid private key: {}", e)))?;

        encode(&header, &claims, &key)
            .map_err(|e| Error::Config(format!("Failed to generate JWT: {}", e)))
    }

    /// Exchange the App JWT for an installation access token
    #[allow(dead_code)]
    async fn get_installation_token(credentials: &GitHubAppCredentials) -> Result<String> {
        let (token, _) = Self::get_installation_token_with_expiry(credentials).await?;
        Ok(token)
    }

    /// Exchange the App JWT for an installation access token, returning expiry time
    async fn get_installation_token_with_expiry(
        credentials: &GitHubAppCredentials,
    ) -> Result<(String, DateTime<Utc>)> {
        let jwt = Self::generate_app_jwt(credentials)?;

        // Use shared HTTP client for efficiency
        let url = format!(
            "https://api.github.com/app/installations/{}/access_tokens",
            credentials.installation_id
        );

        let response = HTTP_CLIENT
            .post(&url)
            .header("Authorization", format!("Bearer {}", jwt))
            .header("Accept", "application/vnd.github+json")
            .header("X-GitHub-Api-Version", "2022-11-28")
            .send()
            .await
            .map_err(|e| Error::GitHub(format!("Failed to request installation token: {}", e)))?;

        if !response.status().is_success() {
            let status = response.status();
            let body = response.text().await.unwrap_or_default();
            return Err(Error::GitHub(format!(
                "Failed to get installation token: HTTP {} - {}",
                status, body
            )));
        }

        let token_response: InstallationToken = response
            .json()
            .await
            .map_err(|e| Error::GitHub(format!("Failed to parse token response: {}", e)))?;

        // Parse expiry time (GitHub returns ISO 8601 format)
        let expires_at = DateTime::parse_from_rfc3339(&token_response.expires_at)
            .map(|dt| dt.with_timezone(&Utc))
            .unwrap_or_else(|_| Utc::now() + Duration::hours(1)); // Default to 1 hour

        debug!(
            installation_id = credentials.installation_id,
            expires_at = %expires_at,
            "Obtained installation access token"
        );

        Ok((token_response.token, expires_at))
    }

    /// Get the current configuration
    pub fn config(&self) -> &CustodianConfig {
        &self.config
    }

    /// Get the octocrab client, falling back to default if not configured
    fn client(&self) -> Arc<Octocrab> {
        self.octocrab.clone().unwrap_or_else(octocrab::instance)
    }

    /// Parse owner/repo from repository string
    fn parse_repo(repo: &str) -> Result<(&str, &str)> {
        let parts: Vec<&str> = repo.split('/').collect();
        if parts.len() != 2 {
            return Err(Error::Validation(format!(
                "Invalid repository format '{}'. Expected 'owner/repo'",
                repo
            )));
        }
        Ok((parts[0], parts[1]))
    }

    /// Check if a branch name matches any protected pattern
    pub fn is_protected(&self, branch_name: &str) -> bool {
        for pattern in &self.config.protected_patterns {
            if Self::matches_glob(branch_name, pattern) {
                return true;
            }
        }
        false
    }

    /// Simple glob matching for branch patterns
    fn matches_glob(name: &str, pattern: &str) -> bool {
        if pattern.ends_with("/*") {
            if let Some(prefix) = pattern.strip_suffix('*') {
                name.starts_with(prefix) && name.len() > prefix.len()
            } else {
                false
            }
        } else if let Some(prefix) = pattern.strip_suffix('*') {
            name.starts_with(prefix)
        } else {
            name == pattern
        }
    }

    /// Get the default branch for a repository
    async fn get_default_branch(&self, owner: &str, repo: &str) -> Result<String> {
        let client = self.client();
        let repo_info = client
            .repos(owner, repo)
            .get()
            .await
            .map_err(|e| Error::GitHub(format!("Failed to get repo info: {}", e)))?;

        Ok(repo_info
            .default_branch
            .unwrap_or_else(|| "main".to_string()))
    }

    /// Check if a branch has been merged into the default branch
    async fn is_branch_merged(
        &self,
        owner: &str,
        repo: &str,
        branch: &str,
        default_branch: &str,
    ) -> Result<bool> {
        let client = self.client();

        // Use the compare API via raw GET request
        let route = format!(
            "/repos/{}/{}/compare/{}...{}",
            owner, repo, default_branch, branch
        );

        let comparison: std::result::Result<serde_json::Value, _> =
            client.get(route, None::<&()>).await;

        match comparison {
            Ok(cmp) => {
                // If ahead_by is 0 and behind_by > 0, the branch was likely merged
                // or if status is "identical" or "behind"
                let status = cmp.get("status").and_then(|s| s.as_str()).unwrap_or("");
                Ok(status == "behind" || status == "identical")
            }
            Err(e) => {
                // If comparison fails, it might be because branch doesn't exist
                debug!(
                    branch = branch,
                    error = %e,
                    "Could not compare branch, assuming not merged"
                );
                Ok(false)
            }
        }
    }

    /// Analyze branches in a repository using the GitHub API
    pub async fn analyze_repository(&self, repo: &str) -> Result<Vec<BranchInfo>> {
        let correlation_id = uuid::Uuid::new_v4().to_string();
        let (owner, repo_name) = Self::parse_repo(repo)?;

        info!(
            correlation_id = %correlation_id,
            repository = %repo,
            "Analyzing repository branches via GitHub API"
        );

        let client = self.client();

        // Get the default branch first
        let default_branch = self.get_default_branch(owner, repo_name).await?;
        debug!(default_branch = %default_branch, "Found default branch");

        // List all branches
        let mut all_branches = Vec::new();
        let mut page = 1u32;

        loop {
            let branches = client
                .repos(owner, repo_name)
                .list_branches()
                .per_page(100)
                .page(page)
                .send()
                .await
                .map_err(|e| Error::GitHub(format!("Failed to list branches: {}", e)))?;

            if branches.items.is_empty() {
                break;
            }

            for branch in branches.items {
                let branch_name = branch.name.clone();
                let is_protected = self.is_protected(&branch_name);

                // Get commit details for the branch via raw API
                let commit_route = format!(
                    "/repos/{}/{}/commits/{}",
                    owner, repo_name, branch.commit.sha
                );
                let commit_info: std::result::Result<serde_json::Value, _> =
                    client.get(&commit_route, None::<&()>).await;

                let (last_commit_date, last_commit_author) = match commit_info {
                    Ok(commit) => {
                        let date: DateTime<Utc> = commit
                            .get("commit")
                            .and_then(|c| c.get("author"))
                            .and_then(|a| a.get("date"))
                            .and_then(|d| d.as_str())
                            .and_then(|d| DateTime::parse_from_rfc3339(d).ok())
                            .map(|d: DateTime<chrono::FixedOffset>| d.with_timezone(&Utc))
                            .unwrap_or_else(Utc::now);

                        let author = commit
                            .get("commit")
                            .and_then(|c| c.get("author"))
                            .and_then(|a| a.get("name"))
                            .and_then(|n| n.as_str())
                            .map(|s| s.to_string())
                            .unwrap_or_else(|| "unknown".to_string());

                        (date, author)
                    }
                    Err(e) => {
                        debug!(
                            branch = %branch_name,
                            error = %e,
                            "Could not get commit info"
                        );
                        (Utc::now(), "unknown".to_string())
                    }
                };

                let age_days = (Utc::now() - last_commit_date).num_days().max(0) as u32;

                // Check if merged (skip for default branch and protected branches)
                let is_merged = if branch_name == default_branch || is_protected {
                    false
                } else {
                    self.is_branch_merged(owner, repo_name, &branch_name, &default_branch)
                        .await
                        .unwrap_or(false)
                };

                all_branches.push(BranchInfo {
                    name: branch_name,
                    sha: branch.commit.sha,
                    last_commit_date,
                    last_commit_author,
                    is_merged,
                    is_protected,
                    age_days,
                });
            }

            // Check if there are more pages
            if branches.next.is_none() {
                break;
            }
            page += 1;
        }

        info!(
            correlation_id = %correlation_id,
            repository = %repo,
            branch_count = all_branches.len(),
            "Branch analysis complete"
        );

        Ok(all_branches)
    }

    /// Delete a branch from GitHub
    async fn delete_branch(&self, owner: &str, repo: &str, branch: &str) -> Result<()> {
        let client = self.client();

        // Delete via refs API
        let url = format!(
            "https://api.github.com/repos/{}/{}/git/refs/heads/{}",
            owner, repo, branch
        );

        // Use the underlying reqwest client for DELETE
        let response = client
            ._delete(url, None::<&()>)
            .await
            .map_err(|e| Error::GitHub(format!("Failed to delete branch '{}': {}", branch, e)))?;

        if response.status().is_success() {
            Ok(())
        } else {
            Err(Error::GitHub(format!(
                "Failed to delete branch '{}': HTTP {}",
                branch,
                response.status()
            )))
        }
    }

    /// Purge stale and merged branches from a repository
    pub async fn purge_repository(&self, repo: &str) -> Result<PurgeResult> {
        let correlation_id = uuid::Uuid::new_v4().to_string();
        let (owner, repo_name) = Self::parse_repo(repo)?;
        let mut result = PurgeResult::new(repo, &correlation_id, self.config.dry_run);

        info!(
            correlation_id = %correlation_id,
            repository = %repo,
            dry_run = self.config.dry_run,
            "Starting branch purge"
        );

        // Analyze branches
        let branches = self.analyze_repository(repo).await?;
        result.total_branches = branches.len() as u32;

        for branch in branches {
            if branch.should_purge(&self.config) {
                let reason = if branch.is_merged { "merged" } else { "stale" };

                if self.config.dry_run {
                    info!(
                        correlation_id = %correlation_id,
                        branch = %branch.name,
                        reason = reason,
                        age_days = branch.age_days,
                        "[DRY RUN] Would purge branch"
                    );
                    result.purged_branches.push(branch.name);
                } else {
                    match self.delete_branch(owner, repo_name, &branch.name).await {
                        Ok(()) => {
                            info!(
                                correlation_id = %correlation_id,
                                branch = %branch.name,
                                reason = reason,
                                "Purged branch"
                            );
                            result.purged_branches.push(branch.name);
                        }
                        Err(e) => {
                            warn!(
                                correlation_id = %correlation_id,
                                branch = %branch.name,
                                error = %e,
                                "Failed to purge branch"
                            );
                            result.errors.push(PurgeError {
                                branch: branch.name,
                                message: e.to_string(),
                            });
                        }
                    }
                }
            } else {
                result.skipped_branches.push(branch.name);
            }
        }

        info!(
            correlation_id = %correlation_id,
            repository = %repo,
            purged = result.purged_branches.len(),
            skipped = result.skipped_branches.len(),
            errors = result.errors.len(),
            "Branch purge complete"
        );

        Ok(result)
    }

    /// Run purge on all configured repositories
    pub async fn run(&self) -> Result<PurgeStats> {
        let mut stats = PurgeStats::default();

        if self.config.repositories.is_empty() {
            return Err(Error::Config(
                "No repositories configured for custodian".to_string(),
            ));
        }

        for repo in &self.config.repositories {
            match self.purge_repository(repo).await {
                Ok(result) => stats.add_result(result),
                Err(e) => {
                    warn!(repository = %repo, error = %e, "Failed to process repository");
                    let mut result = PurgeResult::new(
                        repo,
                        uuid::Uuid::new_v4().to_string(),
                        self.config.dry_run,
                    );
                    result.errors.push(PurgeError {
                        branch: String::new(),
                        message: format!("Repository error: {}", e),
                    });
                    stats.add_result(result);
                }
            }
        }

        Ok(stats)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_is_protected() {
        let agent = CustodianAgent::with_defaults();

        assert!(agent.is_protected("main"));
        assert!(agent.is_protected("master"));
        assert!(agent.is_protected("develop"));
        assert!(agent.is_protected("release/v1.0"));
        assert!(agent.is_protected("hotfix/urgent-fix"));

        assert!(!agent.is_protected("feature/my-work"));
        assert!(!agent.is_protected("bugfix/fix-123"));
    }

    #[test]
    fn test_glob_matching() {
        assert!(CustodianAgent::matches_glob("release/v1.0", "release/*"));
        assert!(CustodianAgent::matches_glob(
            "release/v2.0-beta",
            "release/*"
        ));
        assert!(!CustodianAgent::matches_glob("release", "release/*"));
        assert!(!CustodianAgent::matches_glob("releases/v1", "release/*"));

        assert!(CustodianAgent::matches_glob("main", "main"));
        assert!(!CustodianAgent::matches_glob("main-backup", "main"));
    }

    #[test]
    fn test_parse_repo() {
        let (owner, repo) = CustodianAgent::parse_repo("stevedores-org/dockworker.ai").unwrap();
        assert_eq!(owner, "stevedores-org");
        assert_eq!(repo, "dockworker.ai");

        assert!(CustodianAgent::parse_repo("invalid").is_err());
        assert!(CustodianAgent::parse_repo("too/many/parts").is_err());
    }

    // Integration tests require GITHUB_TOKEN
    #[tokio::test]
    #[ignore = "requires GITHUB_TOKEN"]
    async fn test_analyze_real_repository() {
        let agent = CustodianAgent::with_defaults().with_env_token();
        let branches = agent
            .analyze_repository("stevedores-org/dockworker.ai")
            .await
            .unwrap();

        assert!(!branches.is_empty());
        // Should have at least main branch
        assert!(branches
            .iter()
            .any(|b| b.name == "main" || b.name == "master"));
    }

    #[tokio::test]
    #[ignore = "requires GITHUB_TOKEN"]
    async fn test_purge_dry_run() {
        let config = CustodianConfig {
            dry_run: true,
            repositories: vec!["stevedores-org/dockworker.ai".to_string()],
            ..Default::default()
        };
        let agent = CustodianAgent::new(config).with_env_token();

        let stats = agent.run().await.unwrap();

        assert_eq!(stats.repositories_processed, 1);
        // In dry run mode, no actual errors should occur
    }

    // Mock tests that don't require GitHub token
    #[test]
    fn test_rate_limit_info() {
        let mut info = RateLimitInfo::default();
        assert!(!info.is_low()); // Default is not low (0/0)

        info.limit = 5000;
        info.remaining = 4500;
        assert!(!info.is_low()); // 90% remaining is not low

        info.remaining = 400;
        assert!(info.is_low()); // 8% remaining is low

        info.remaining = 500;
        assert!(!info.is_low()); // Exactly 10% is not low
    }

    #[test]
    fn test_token_needs_refresh() {
        let agent = CustodianAgent::with_defaults();
        assert!(!agent.token_needs_refresh()); // No token set

        // Would need to set token_expires_at to test expiry logic
        // but that requires modifying the struct directly
    }

    #[test]
    fn test_config_defaults() {
        let config = CustodianConfig::default();
        assert_eq!(config.max_age_days, 90);
        assert!(config.protected_patterns.contains(&"main".to_string()));
        assert!(config.protected_patterns.contains(&"master".to_string()));
        assert!(!config.dry_run);
        assert!(config.purge_merged);
    }

    #[test]
    fn test_branch_info_should_purge() {
        let config = CustodianConfig::default();

        // Stale branch should be purged
        let stale_branch = BranchInfo {
            name: "feature/old".to_string(),
            sha: "abc123".to_string(),
            last_commit_date: Utc::now() - Duration::days(100),
            last_commit_author: "test".to_string(),
            is_merged: false,
            is_protected: false,
            age_days: 100,
        };
        assert!(stale_branch.should_purge(&config));

        // Protected branch should not be purged
        let protected_branch = BranchInfo {
            name: "main".to_string(),
            sha: "abc123".to_string(),
            last_commit_date: Utc::now() - Duration::days(100),
            last_commit_author: "test".to_string(),
            is_merged: false,
            is_protected: true,
            age_days: 100,
        };
        assert!(!protected_branch.should_purge(&config));

        // Recent branch should not be purged
        let recent_branch = BranchInfo {
            name: "feature/new".to_string(),
            sha: "abc123".to_string(),
            last_commit_date: Utc::now(),
            last_commit_author: "test".to_string(),
            is_merged: false,
            is_protected: false,
            age_days: 0,
        };
        assert!(!recent_branch.should_purge(&config));

        // Merged branch should be purged (if purge_merged is true)
        let merged_branch = BranchInfo {
            name: "feature/merged".to_string(),
            sha: "abc123".to_string(),
            last_commit_date: Utc::now(),
            last_commit_author: "test".to_string(),
            is_merged: true,
            is_protected: false,
            age_days: 1,
        };
        assert!(merged_branch.should_purge(&config));
    }
}
