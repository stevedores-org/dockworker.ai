use crate::error::AppError;
use chrono::{DateTime, Duration, Utc};
use jsonwebtoken::{encode, Algorithm, EncodingKey, Header};
use serde::{Deserialize, Serialize};
use tracing::{debug, info};

/// Credentials for GitHub App authentication.
#[derive(Debug, Clone)]
pub struct GitHubAppCredentials {
    pub app_id: u64,
    pub installation_id: u64,
    pub private_key: String,
}

/// The kind of authentication in use.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum AuthKind {
    App,
    Token,
    Unauthenticated,
}

/// Represents a resolved GitHub authentication state.
#[derive(Debug, Clone)]
pub struct GitHubAuth {
    pub kind: AuthKind,
    pub token: String,
    pub expires_at: Option<DateTime<Utc>>,
}

impl GitHubAuth {
    /// Create an unauthenticated instance.
    pub fn unauthenticated() -> Self {
        Self {
            kind: AuthKind::Unauthenticated,
            token: String::new(),
            expires_at: None,
        }
    }

    /// Create a token-based auth instance.
    pub fn from_token(token: String) -> Self {
        Self {
            kind: AuthKind::Token,
            token,
            expires_at: None,
        }
    }

    /// Returns true if the token is expired (only relevant for App auth).
    pub fn is_expired(&self) -> bool {
        match self.expires_at {
            Some(exp) => Utc::now() >= exp,
            None => false,
        }
    }
}

/// JWT claims for GitHub App authentication.
#[derive(Debug, Serialize, Deserialize)]
pub struct GitHubAppClaims {
    pub iat: i64,
    pub exp: i64,
    pub iss: String,
}

/// Response from the GitHub installation token exchange.
#[derive(Debug, Deserialize)]
pub struct InstallationToken {
    pub token: String,
    pub expires_at: String,
}

/// Generate a JWT for GitHub App authentication.
///
/// The JWT is signed with RS256 and includes:
/// - `iat`: now - 60 seconds (clock skew allowance)
/// - `exp`: now + 600 seconds (10 minute validity)
/// - `iss`: the app_id as a string
pub fn generate_app_jwt(app_id: u64, private_key: &str) -> Result<String, AppError> {
    let now = Utc::now();
    let iat = (now - Duration::seconds(60)).timestamp();
    let exp = (now + Duration::seconds(600)).timestamp();

    let claims = GitHubAppClaims {
        iat,
        exp,
        iss: app_id.to_string(),
    };

    let header = Header::new(Algorithm::RS256);
    let key = EncodingKey::from_rsa_pem(private_key.as_bytes())
        .map_err(|e| AppError::Auth(format!("Invalid RSA private key: {e}")))?;

    let token = encode(&header, &claims, &key)?;
    debug!("Generated GitHub App JWT for app_id={}", app_id);
    Ok(token)
}

/// Exchange a GitHub App JWT for an installation access token.
pub async fn exchange_for_installation_token(
    jwt: &str,
    installation_id: u64,
) -> Result<InstallationToken, AppError> {
    let url = format!("https://api.github.com/app/installations/{installation_id}/access_tokens");

    let client = reqwest::Client::new();
    let resp = client
        .post(&url)
        .header("Authorization", format!("Bearer {jwt}"))
        .header("Accept", "application/vnd.github+json")
        .header("User-Agent", "dockworker-custodian")
        .header("X-GitHub-Api-Version", "2022-11-28")
        .send()
        .await
        .map_err(|e| AppError::GitHubApi(format!("Failed to request installation token: {e}")))?;

    if !resp.status().is_success() {
        let status = resp.status();
        let body = resp.text().await.unwrap_or_else(|_| "unknown".to_string());
        return Err(AppError::GitHubApi(format!(
            "Installation token exchange failed ({status}): {body}"
        )));
    }

    let token: InstallationToken = resp
        .json()
        .await
        .map_err(|e| AppError::GitHubApi(format!("Failed to parse installation token: {e}")))?;

    debug!(
        "Obtained installation token for installation_id={}",
        installation_id
    );
    Ok(token)
}

/// Environment variable provider trait for testability.
pub trait EnvProvider {
    fn get(&self, key: &str) -> Option<String>;
}

/// Default provider that reads from `std::env`.
pub struct StdEnv;

impl EnvProvider for StdEnv {
    fn get(&self, key: &str) -> Option<String> {
        std::env::var(key).ok()
    }
}

/// Authenticate from environment variables with priority:
/// 1. GitHub App (GITHUB_APP_ID + GITHUB_INSTALLATION_ID + GITHUB_APP_PRIVATE_KEY)
/// 2. Personal token (GITHUB_TOKEN)
/// 3. Unauthenticated
pub async fn authenticate_from_env() -> Result<GitHubAuth, AppError> {
    authenticate_with_provider(&StdEnv).await
}

/// Authenticate using the given environment provider. Extracted for testability.
pub async fn authenticate_with_provider(env: &dyn EnvProvider) -> Result<GitHubAuth, AppError> {
    let app_id = env.get("GITHUB_APP_ID");
    let installation_id = env.get("GITHUB_INSTALLATION_ID");
    let private_key = env.get("GITHUB_APP_PRIVATE_KEY");

    // Priority 1: GitHub App
    if let (Some(app_id_str), Some(install_id_str), Some(pem)) =
        (app_id, installation_id, private_key)
    {
        let app_id: u64 = app_id_str
            .parse()
            .map_err(|_| AppError::Config("GITHUB_APP_ID must be a number".into()))?;
        let installation_id: u64 = install_id_str
            .parse()
            .map_err(|_| AppError::Config("GITHUB_INSTALLATION_ID must be a number".into()))?;

        info!("Authenticating as GitHub App (app_id={})", app_id);
        let jwt = generate_app_jwt(app_id, &pem)?;
        let token = exchange_for_installation_token(&jwt, installation_id).await?;
        let expires_at = DateTime::parse_from_rfc3339(&token.expires_at)
            .map(|dt| dt.with_timezone(&Utc))
            .ok();

        return Ok(GitHubAuth {
            kind: AuthKind::App,
            token: token.token,
            expires_at,
        });
    }

    // Priority 2: Personal token
    if let Some(token) = env.get("GITHUB_TOKEN") {
        if !token.is_empty() {
            info!("Authenticating with personal token");
            return Ok(GitHubAuth::from_token(token));
        }
    }

    // Priority 3: Unauthenticated
    info!("No GitHub credentials found, running unauthenticated");
    Ok(GitHubAuth::unauthenticated())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    /// Test-only env provider that returns values from a HashMap.
    /// Thread-safe: no mutation of real process environment.
    struct MockEnv {
        vars: HashMap<String, String>,
    }

    impl MockEnv {
        fn new() -> Self {
            Self {
                vars: HashMap::new(),
            }
        }

        fn set(mut self, key: &str, value: &str) -> Self {
            self.vars.insert(key.to_string(), value.to_string());
            self
        }
    }

    impl EnvProvider for MockEnv {
        fn get(&self, key: &str) -> Option<String> {
            self.vars.get(key).cloned()
        }
    }

    fn test_private_key() -> String {
        use std::process::Command;
        use std::sync::OnceLock;

        static KEY: OnceLock<String> = OnceLock::new();
        KEY.get_or_init(|| {
            let output = Command::new("openssl")
                .args(["genrsa", "2048"])
                .output()
                .expect("openssl must be available to run github_auth tests");
            assert!(output.status.success(), "openssl genrsa failed");
            String::from_utf8(output.stdout).expect("openssl output must be utf-8 PEM")
        })
        .clone()
    }

    #[test]
    fn test_generate_jwt_has_correct_claims() {
        let pem = test_private_key();
        let jwt = generate_app_jwt(12345, &pem).unwrap();

        // Decode without verification to inspect claims
        let mut validation = jsonwebtoken::Validation::new(Algorithm::RS256);
        validation.insecure_disable_signature_validation();
        validation.set_required_spec_claims::<&str>(&[]);

        let key = jsonwebtoken::DecodingKey::from_secret(b"unused");
        let token_data = jsonwebtoken::decode::<GitHubAppClaims>(&jwt, &key, &validation).unwrap();

        assert_eq!(token_data.claims.iss, "12345");
        assert!(token_data.claims.iat > 0);
        assert!(token_data.claims.exp > token_data.claims.iat);
    }

    #[test]
    fn test_generate_jwt_rs256_algorithm() {
        let pem = test_private_key();
        let jwt = generate_app_jwt(12345, &pem).unwrap();

        let header = jsonwebtoken::decode_header(&jwt).unwrap();
        assert_eq!(header.alg, Algorithm::RS256);
    }

    #[test]
    fn test_jwt_expiry_10_minutes() {
        let pem = test_private_key();
        let jwt = generate_app_jwt(12345, &pem).unwrap();

        let mut validation = jsonwebtoken::Validation::new(Algorithm::RS256);
        validation.insecure_disable_signature_validation();
        validation.set_required_spec_claims::<&str>(&[]);

        let key = jsonwebtoken::DecodingKey::from_secret(b"unused");
        let token_data = jsonwebtoken::decode::<GitHubAppClaims>(&jwt, &key, &validation).unwrap();

        // exp - iat should be 660 (600 + 60 skew)
        let diff = token_data.claims.exp - token_data.claims.iat;
        assert_eq!(diff, 660);
    }

    #[tokio::test]
    async fn test_authenticate_falls_back_to_token() {
        let env = MockEnv::new().set("GITHUB_TOKEN", "ghp_test_token_123");

        let auth = authenticate_with_provider(&env).await.unwrap();
        assert_eq!(auth.kind, AuthKind::Token);
        assert_eq!(auth.token, "ghp_test_token_123");
    }

    #[tokio::test]
    async fn test_authenticate_unauthenticated_when_no_vars() {
        let env = MockEnv::new();

        let auth = authenticate_with_provider(&env).await.unwrap();
        assert_eq!(auth.kind, AuthKind::Unauthenticated);
        assert!(auth.token.is_empty());
    }

    #[tokio::test]
    async fn test_authenticate_empty_token_is_unauthenticated() {
        let env = MockEnv::new().set("GITHUB_TOKEN", "");

        let auth = authenticate_with_provider(&env).await.unwrap();
        assert_eq!(auth.kind, AuthKind::Unauthenticated);
    }

    #[tokio::test]
    async fn test_authenticate_token_ignored_when_app_vars_present() {
        // When all 3 app vars are set, it tries App auth (which will fail
        // without a real PEM key or network). This verifies the priority
        // logic: app vars take precedence over GITHUB_TOKEN.
        let env = MockEnv::new()
            .set("GITHUB_APP_ID", "12345")
            .set("GITHUB_INSTALLATION_ID", "67890")
            .set("GITHUB_APP_PRIVATE_KEY", "not-a-real-pem")
            .set("GITHUB_TOKEN", "ghp_should_be_ignored");

        let result = authenticate_with_provider(&env).await;
        // Should fail on invalid PEM, but it tried App auth first (not Token)
        assert!(result.is_err());
        let err = result.unwrap_err().to_string();
        assert!(
            err.contains("Invalid RSA private key"),
            "expected PEM error, got: {err}"
        );
    }

    #[tokio::test]
    async fn test_authenticate_invalid_app_id_returns_config_error() {
        let env = MockEnv::new()
            .set("GITHUB_APP_ID", "not-a-number")
            .set("GITHUB_INSTALLATION_ID", "67890")
            .set("GITHUB_APP_PRIVATE_KEY", "pem-data");

        let result = authenticate_with_provider(&env).await;
        assert!(result.is_err());
        let err = result.unwrap_err().to_string();
        assert!(err.contains("GITHUB_APP_ID must be a number"));
    }

    #[test]
    fn test_unauthenticated_not_expired() {
        let auth = GitHubAuth::unauthenticated();
        assert!(!auth.is_expired());
    }

    #[test]
    fn test_expired_token() {
        let auth = GitHubAuth {
            kind: AuthKind::App,
            token: "test".to_string(),
            expires_at: Some(Utc::now() - Duration::hours(1)),
        };
        assert!(auth.is_expired());
    }

    #[test]
    fn test_future_token_not_expired() {
        let auth = GitHubAuth {
            kind: AuthKind::App,
            token: "test".to_string(),
            expires_at: Some(Utc::now() + Duration::hours(1)),
        };
        assert!(!auth.is_expired());
    }
}
