use crate::custodian::models::{BranchInfo, CustodianConfig, PurgeResult};
use crate::error::AppError;
use crate::github_auth::{
    authenticate_from_env, exchange_for_installation_token, generate_app_jwt, AuthKind,
    GitHubAppCredentials, GitHubAuth,
};
use chrono::Utc;
use serde::Deserialize;
use tracing::{debug, error, info, warn};

/// The Custodian Agent manages stale branch cleanup with GitHub App auth.
#[derive(Clone)]
pub struct CustodianAgent {
    client: reqwest::Client,
    auth: GitHubAuth,
    config: CustodianConfig,
    /// Stored credentials for token refresh (App auth only).
    app_credentials: Option<GitHubAppCredentials>,
}

/// Builder for constructing a CustodianAgent.
pub struct CustodianAgentBuilder {
    config: CustodianConfig,
}

#[derive(Deserialize)]
struct GitHubBranch {
    name: String,
    commit: GitHubCommitRef,
    protected: bool,
}

#[derive(Deserialize)]
struct GitHubCommitRef {
    sha: String,
}

#[derive(Deserialize)]
struct GitHubCommitDetail {
    commit: GitHubCommitInner,
}

#[derive(Deserialize)]
struct GitHubCommitInner {
    committer: Option<GitHubCommitter>,
}

#[derive(Deserialize)]
struct GitHubCommitter {
    date: Option<String>,
}

#[derive(Deserialize)]
struct GitHubComparison {
    ahead_by: i64,
}

#[derive(Deserialize)]
struct GitHubRepo {
    default_branch: Option<String>,
}

impl CustodianAgent {
    /// Start building a CustodianAgent with default config.
    pub fn with_defaults() -> CustodianAgentBuilder {
        CustodianAgentBuilder {
            config: CustodianConfig::default(),
        }
    }

    /// Create a new CustodianAgent with the given auth and config.
    pub fn new(auth: GitHubAuth, config: CustodianConfig) -> Self {
        Self {
            client: reqwest::Client::new(),
            auth,
            config,
            app_credentials: None,
        }
    }

    /// Create a new CustodianAgent with stored credentials for token refresh.
    pub fn new_with_credentials(
        auth: GitHubAuth,
        config: CustodianConfig,
        credentials: GitHubAppCredentials,
    ) -> Self {
        Self {
            client: reqwest::Client::new(),
            auth,
            config,
            app_credentials: Some(credentials),
        }
    }

    /// Refresh the installation token if expired. Returns an error if
    /// credentials are not available for refresh.
    pub async fn ensure_valid_token(&mut self) -> Result<(), AppError> {
        if self.auth.kind != AuthKind::App || !self.auth.is_expired() {
            return Ok(());
        }

        let creds = self.app_credentials.as_ref().ok_or_else(|| {
            AppError::Auth("App token expired but no credentials stored for refresh".into())
        })?;

        info!("App token expired, refreshing...");
        let jwt = generate_app_jwt(creds.app_id, &creds.private_key)?;
        let token = exchange_for_installation_token(&jwt, creds.installation_id).await?;

        self.auth.expires_at = chrono::DateTime::parse_from_rfc3339(&token.expires_at)
            .map(|dt| dt.with_timezone(&Utc))
            .ok();
        self.auth.token = token.token;

        info!("App token refreshed successfully");
        Ok(())
    }

    /// Get a reference to the current config.
    pub fn config(&self) -> &CustodianConfig {
        &self.config
    }

    /// Get a reference to the current auth state.
    pub fn auth(&self) -> &GitHubAuth {
        &self.auth
    }

    /// Build authorization headers for GitHub API requests.
    fn auth_headers(&self) -> Vec<(&'static str, String)> {
        let mut headers = vec![
            ("Accept", "application/vnd.github+json".to_string()),
            ("User-Agent", "dockworker-custodian".to_string()),
            ("X-GitHub-Api-Version", "2022-11-28".to_string()),
        ];

        if !self.auth.token.is_empty() {
            headers.push(("Authorization", format!("Bearer {}", self.auth.token)));
        }

        headers
    }

    /// Make an authenticated GET request to the GitHub API.
    async fn github_get<T: serde::de::DeserializeOwned>(&self, path: &str) -> Result<T, AppError> {
        let url = format!("https://api.github.com{path}");
        let mut req = self.client.get(&url);

        for (key, value) in self.auth_headers() {
            req = req.header(key, value);
        }

        let resp = req
            .send()
            .await
            .map_err(|e| AppError::GitHubApi(format!("Request failed: {e}")))?;

        if !resp.status().is_success() {
            let status = resp.status();
            let body = resp.text().await.unwrap_or_default();
            return Err(AppError::GitHubApi(format!(
                "GitHub API error ({status}): {body}"
            )));
        }

        resp.json()
            .await
            .map_err(|e| AppError::GitHubApi(format!("Failed to parse response: {e}")))
    }

    /// Make an authenticated DELETE request to the GitHub API.
    async fn github_delete(&self, path: &str) -> Result<(), AppError> {
        let url = format!("https://api.github.com{path}");
        let mut req = self.client.delete(&url);

        for (key, value) in self.auth_headers() {
            req = req.header(key, value);
        }

        let resp = req
            .send()
            .await
            .map_err(|e| AppError::GitHubApi(format!("Delete request failed: {e}")))?;

        if !resp.status().is_success() {
            let status = resp.status();
            let body = resp.text().await.unwrap_or_default();
            return Err(AppError::GitHubApi(format!(
                "Delete failed ({status}): {body}"
            )));
        }

        Ok(())
    }

    /// Audit a repository and return information about all branches.
    pub async fn audit_repository(
        &mut self,
        owner: &str,
        repo: &str,
    ) -> Result<Vec<BranchInfo>, AppError> {
        self.ensure_valid_token().await?;
        info!("Auditing repository {}/{}", owner, repo);

        // Get default branch
        let repo_info: GitHubRepo = self.github_get(&format!("/repos/{owner}/{repo}")).await?;
        let default_branch = repo_info
            .default_branch
            .unwrap_or_else(|| "main".to_string());

        // List all branches
        let branches: Vec<GitHubBranch> = self
            .github_get(&format!("/repos/{owner}/{repo}/branches?per_page=100"))
            .await?;

        let mut results = Vec::new();

        for branch in &branches {
            // Get commit details for age calculation
            let commit: Result<GitHubCommitDetail, _> = self
                .github_get(&format!(
                    "/repos/{owner}/{repo}/commits/{}",
                    branch.commit.sha
                ))
                .await;

            let (last_commit_date, age_days) = match commit {
                Ok(c) => {
                    let date_str = c.commit.committer.and_then(|c| c.date).unwrap_or_default();

                    let age = if let Ok(dt) = chrono::DateTime::parse_from_rfc3339(&date_str) {
                        Utc::now()
                            .signed_duration_since(dt.with_timezone(&Utc))
                            .num_days()
                    } else {
                        0
                    };
                    (date_str, age)
                }
                Err(e) => {
                    warn!(
                        "Could not get commit info for branch {}: {}",
                        branch.name, e
                    );
                    (String::new(), 0)
                }
            };

            // Check if merged (only for non-protected, non-default branches)
            let is_merged = if !branch.protected && branch.name != default_branch {
                match self
                    .github_get::<GitHubComparison>(&format!(
                        "/repos/{owner}/{repo}/compare/{default_branch}...{}",
                        branch.commit.sha
                    ))
                    .await
                {
                    Ok(cmp) => cmp.ahead_by == 0,
                    Err(_) => false,
                }
            } else {
                false
            };

            results.push(BranchInfo {
                name: branch.name.clone(),
                last_commit_date,
                is_merged,
                age_days,
                is_protected: branch.protected,
            });
        }

        info!(
            "Audit complete for {}/{}: {} branches found",
            owner,
            repo,
            results.len()
        );
        Ok(results)
    }

    /// Purge (delete) specified branches from a repository.
    pub async fn purge_branches(
        &mut self,
        owner: &str,
        repo: &str,
        branches: &[String],
        dry_run: bool,
    ) -> Result<PurgeResult, AppError> {
        self.ensure_valid_token().await?;
        info!(
            "Purging branches from {}/{} (dry_run={}, count={})",
            owner,
            repo,
            dry_run,
            branches.len()
        );

        let mut deleted = Vec::new();
        let mut skipped = Vec::new();
        let mut errors = Vec::new();

        for branch_name in branches {
            // Check exclusion
            if self.config.should_exclude(branch_name) {
                debug!("Skipping excluded branch: {}", branch_name);
                skipped.push(branch_name.clone());
                continue;
            }

            if dry_run {
                debug!("[DRY RUN] Would delete branch: {}", branch_name);
                deleted.push(branch_name.clone());
                continue;
            }

            match self
                .github_delete(&format!(
                    "/repos/{owner}/{repo}/git/refs/heads/{branch_name}"
                ))
                .await
            {
                Ok(()) => {
                    info!("Deleted branch: {}", branch_name);
                    deleted.push(branch_name.clone());
                }
                Err(e) => {
                    error!("Failed to delete branch {}: {}", branch_name, e);
                    errors.push(format!("{branch_name}: {e}"));
                }
            }
        }

        Ok(PurgeResult {
            analyzed: branches.len(),
            deleted,
            skipped,
            errors,
            dry_run,
        })
    }
}

impl CustodianAgentBuilder {
    /// Set custom configuration.
    pub fn config(mut self, config: CustodianConfig) -> Self {
        self.config = config;
        self
    }

    /// Build with authentication from environment variables.
    pub async fn with_env_auth(self) -> Result<CustodianAgent, AppError> {
        let auth = authenticate_from_env().await?;
        Ok(CustodianAgent::new(auth, self.config))
    }

    /// Build with explicit GitHub App credentials.
    pub async fn with_github_app(
        self,
        creds: GitHubAppCredentials,
    ) -> Result<CustodianAgent, AppError> {
        let jwt = generate_app_jwt(creds.app_id, &creds.private_key)?;
        let token = exchange_for_installation_token(&jwt, creds.installation_id).await?;

        let expires_at = chrono::DateTime::parse_from_rfc3339(&token.expires_at)
            .map(|dt| dt.with_timezone(&Utc))
            .ok();

        let auth = GitHubAuth {
            kind: AuthKind::App,
            token: token.token,
            expires_at,
        };

        Ok(CustodianAgent::new_with_credentials(
            auth,
            self.config,
            creds,
        ))
    }

    /// Build with unauthenticated access.
    pub fn unauthenticated(self) -> CustodianAgent {
        CustodianAgent::new(GitHubAuth::unauthenticated(), self.config)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_builder_creates_unauthenticated_agent() {
        let agent = CustodianAgent::with_defaults().unauthenticated();
        assert_eq!(agent.auth().kind, AuthKind::Unauthenticated);
        assert_eq!(agent.config().max_age_days, 90);
        assert!(agent.config().dry_run);
    }

    #[test]
    fn test_agent_new_with_token() {
        let auth = GitHubAuth::from_token("test-token".to_string());
        let config = CustodianConfig::default();
        let agent = CustodianAgent::new(auth, config);

        assert_eq!(agent.auth().kind, AuthKind::Token);
        assert_eq!(agent.auth().token, "test-token");
    }

    #[test]
    fn test_agent_config_exclude() {
        let agent = CustodianAgent::with_defaults().unauthenticated();
        assert!(agent.config().should_exclude("main"));
        assert!(agent.config().should_exclude("develop"));
        assert!(agent.config().should_exclude("release/v1.0"));
        assert!(!agent.config().should_exclude("feature/my-branch"));
    }
}
