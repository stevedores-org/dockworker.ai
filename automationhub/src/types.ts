/** Environment bindings for the automationhub Worker. */
export interface Env {
  /** RSA private key in PEM format for signing JWTs. */
  PRIVATE_KEY_PEM: string;
  /** RSA public key in JWK JSON for JWKS endpoint. */
  PUBLIC_KEY_JWK: string;
  /** Issuer URL for OIDC discovery. */
  ISSUER: string;
  /** JWT time-to-live in seconds (default: 300). */
  TOKEN_TTL_SECONDS: string;
  /** Token cache TTL in seconds (default: 900). */
  CACHE_TTL_SECONDS: string;
  /** Optional: shared secret for /token-exchange validation. */
  HUB_SHARED_SECRET?: string;
}

/** Token exchange request body. */
export interface TokenExchangeRequest {
  /** The source OIDC token to validate. */
  source_token: string;
  /** Requested scopes for the new token. */
  scopes?: string[];
  /** Target audience for the new token. */
  audience?: string;
}

/** Token exchange response. */
export interface TokenExchangeResponse {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  scope?: string;
}

/** Mint request body (direct token issuance). */
export interface MintRequest {
  /** Subject claim for the token. */
  sub: string;
  /** Audience claim. */
  aud: string;
  /** Optional scopes. */
  scopes?: string[];
  /** Optional custom claims. */
  claims?: Record<string, unknown>;
}

/** Health check response. */
export interface HealthResponse {
  status: 'healthy' | 'degraded' | 'unhealthy';
  version: string;
  timestamp: string;
  checks: {
    signing_key: boolean;
    issuer_configured: boolean;
  };
}

/** OIDC Discovery document. */
export interface OIDCDiscovery {
  issuer: string;
  jwks_uri: string;
  token_endpoint: string;
  response_types_supported: string[];
  subject_types_supported: string[];
  id_token_signing_alg_values_supported: string[];
  grant_types_supported: string[];
}
