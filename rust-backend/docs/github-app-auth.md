# GitHub App Authentication

The Custodian Agent supports authentication via GitHub App, which is the recommended method for production deployments.

## Why GitHub App?

| Feature     | Personal Token       | GitHub App                  |
| ----------- | -------------------- | --------------------------- |
| Security    | Tied to user account | Isolated app identity       |
| Permissions | Broad scopes         | Fine-grained per-repo       |
| Audit Trail | Shows as user        | Shows as app                |
| Rate Limits | 5,000/hour           | 5,000/hour per installation |
| Rotation    | Manual               | Automatic (tokens expire)   |

## Configuration

### stevedores-org-bot App

The organization uses the **stevedores-org-bot** GitHub App:

| Field           | Value                  |
| --------------- | ---------------------- |
| App Name        | stevedores-org-bot           |
| App ID          | `2665041`              |
| Client ID       | `Iv23li5gFIYheSZg3Xbc` |
| Installation ID | `104427264`            |

### Environment Variables

```bash
# GitHub App authentication (recommended)
export GITHUB_APP_ID=2665041
export GITHUB_INSTALLATION_ID=104427264
export GITHUB_APP_PRIVATE_KEY="$(cat /path/to/stevedores-org-bot.pem)"
```

### Fallback

If GitHub App credentials are not set, the agent falls back to:

```bash
export GITHUB_TOKEN=ghp_your_personal_access_token
```

## Usage

### Auto-Detection (Recommended)

```rust
use dockworker_core::{CustodianAgent, CustodianConfig};

// Automatically uses GitHub App if configured, falls back to token
let agent = CustodianAgent::with_defaults()
    .with_env_auth()
    .await;
```

### Explicit GitHub App

```rust
use dockworker_core::{CustodianAgent, GitHubAppCredentials};

// From environment
let credentials = GitHubAppCredentials::from_env()
    .expect("GitHub App credentials not set");

let agent = CustodianAgent::with_defaults()
    .with_github_app(credentials)
    .await?;
```

### From Private Key File

```rust
use dockworker_core::{CustodianAgent, GitHubAppCredentials};

let credentials = GitHubAppCredentials::with_private_key_file(
    2665041,                    // App ID
    104427264,                  // Installation ID
    "/secrets/stevedores-org-bot.pem" // Private key path
)?;

let agent = CustodianAgent::with_defaults()
    .with_github_app(credentials)
    .await?;
```

## How It Works

```
┌─────────────────────────────────────────────────────────────────┐
│                    GitHub App Auth Flow                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  1. Generate JWT (valid 10 min)                                 │
│     ┌──────────────┐                                            │
│     │ Private Key  │──► Sign JWT with RS256                     │
│     │ + App ID     │    Claims: iat, exp, iss                   │
│     └──────────────┘                                            │
│                                                                 │
│  2. Exchange JWT for Installation Token                         │
│     ┌──────────────┐     ┌──────────────┐                       │
│     │     JWT      │────►│ GitHub API   │                       │
│     └──────────────┘     │ /app/install │                       │
│                          │ ations/{id}/ │                       │
│                          │ access_tokens│                       │
│                          └──────┬───────┘                       │
│                                 │                               │
│                                 ▼                               │
│                          Installation Token                     │
│                          (valid 1 hour)                         │
│                                                                 │
│  3. Use Installation Token for API calls                        │
│     ┌──────────────┐     ┌──────────────┐                       │
│     │ Install Token│────►│ GitHub API   │                       │
│     └──────────────┘     │ repos, refs, │                       │
│                          │ branches...  │                       │
│                          └──────────────┘                       │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

## Required Permissions

The GitHub App needs these permissions to function:

### Repository Permissions

| Permission | Access       | Purpose                      |
| ---------- | ------------ | ---------------------------- |
| Contents   | Read & Write | Delete branches              |
| Metadata   | Read         | List branches, get repo info |

### Organization Permissions

| Permission | Access | Purpose                             |
| ---------- | ------ | ----------------------------------- |
| Members    | Read   | (Optional) Filter by team ownership |

## Security Best Practices

1. **Store private key securely**
   - Use GCP Secret Manager, AWS Secrets Manager, or HashiCorp Vault
   - Never commit the private key to version control
   - Rotate keys periodically

2. **Limit installation scope**
   - Only install the App on repositories that need it
   - Review permissions regularly

3. **Monitor usage**
   - Check the App's audit log in GitHub
   - Set up alerts for unusual activity

## Kubernetes Deployment

Example secret and deployment configuration:

```yaml
# secret.yaml
apiVersion: v1
kind: Secret
metadata:
  name: github-app-credentials
type: Opaque
stringData:
  GITHUB_APP_ID: '2665041'
  GITHUB_INSTALLATION_ID: '104427264'
  GITHUB_APP_PRIVATE_KEY: |
    # PKCS#8 PEM from GitHub App settings or Secret Manager (multi-line)
```

```yaml
# deployment.yaml
spec:
  containers:
    - name: dockworker-api
      envFrom:
        - secretRef:
            name: github-app-credentials
```

## Troubleshooting

### "Failed to generate JWT: Invalid private key"

- Ensure the private key is in PEM format
- Check for extra whitespace or newlines
- Verify the key matches the App ID

### "Failed to get installation token: HTTP 401"

- The JWT may have expired (10 min max)
- The App ID in the JWT doesn't match the private key
- The private key was regenerated but not updated

### "Failed to get installation token: HTTP 404"

- The Installation ID is incorrect
- The App is not installed on the target organization
- The App was uninstalled

### Rate Limiting

If you hit rate limits:

- Check `X-RateLimit-Remaining` header
- Installation tokens have separate limits per installation
- Consider caching the installation token (valid for 1 hour)

## References

- [GitHub App Authentication](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/about-authentication-with-a-github-app)
- [Installation Access Tokens](https://docs.github.com/en/rest/apps/apps#create-an-installation-access-token-for-an-app)
- [stevedores-org-bot App Settings](https://github.com/organizations/stevedores-org/settings/apps/stevedores-org-bot)
