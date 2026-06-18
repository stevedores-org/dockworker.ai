import { importPrivateKey, parseJwk, signJwt, verifyJwt } from './crypto.js';
import type {
  Env,
  HealthResponse,
  MintRequest,
  OIDCDiscovery,
  TokenExchangeRequest,
  TokenExchangeResponse
} from './types.js';

/** Constant-time string comparison to prevent timing attacks. */
function constantTimeCompare(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

/** OIDC Discovery document handler. */
export function handleDiscovery(env: Env): Response {
  const issuer = env.ISSUER;
  const discovery: OIDCDiscovery = {
    issuer,
    jwks_uri: `${issuer}/.well-known/jwks.json`,
    token_endpoint: `${issuer}/token-exchange`,
    response_types_supported: ['token'],
    subject_types_supported: ['public'],
    id_token_signing_alg_values_supported: ['RS256'],
    grant_types_supported: ['urn:ietf:params:oauth:grant-type:token-exchange']
  };
  return Response.json(discovery, {
    headers: { 'Cache-Control': 'public, max-age=3600' }
  });
}

/** JWKS endpoint handler. */
export function handleJwks(env: Env): Response {
  const jwk = parseJwk(env.PUBLIC_KEY_JWK);
  const jwks = {
    keys: [
      {
        ...jwk,
        kid: 'automationhub-1',
        use: 'sig',
        alg: 'RS256'
      }
    ]
  };
  return Response.json(jwks, {
    headers: { 'Cache-Control': 'public, max-age=3600' }
  });
}

/** Health check handler. */
export function handleHealth(env: Env): Response {
  const health: HealthResponse = {
    status: env.PRIVATE_KEY_PEM && env.PUBLIC_KEY_JWK ? 'healthy' : 'degraded',
    version: '0.1.0',
    timestamp: new Date().toISOString(),
    checks: {
      signing_key: !!env.PRIVATE_KEY_PEM,
      issuer_configured: !!env.ISSUER
    }
  };
  const status = health.status === 'healthy' ? 200 : 503;
  return Response.json(health, { status });
}

/** Token mint handler — issues a new signed JWT. */
export async function handleMint(request: Request, env: Env): Promise<Response> {
  const body = (await request.json()) as MintRequest;

  if (!body.sub || !body.aud) {
    return Response.json(
      { error: 'missing_fields', message: 'sub and aud are required' },
      { status: 400 }
    );
  }

  const ttl = env.TOKEN_TTL_SECONDS != null ? parseInt(env.TOKEN_TTL_SECONDS, 10) : 300;
  const privateKey = await importPrivateKey(env.PRIVATE_KEY_PEM);

  const payload = {
    sub: body.sub,
    aud: body.aud,
    scope: body.scopes?.join(' ') || '',
    ...(body.claims || {})
  };

  const token = await signJwt(privateKey, payload, env.ISSUER, ttl);

  return Response.json({
    access_token: token,
    token_type: 'Bearer' as const,
    expires_in: ttl,
    scope: payload.scope || undefined
  } satisfies TokenExchangeResponse);
}

/** Token exchange handler — validates source token and issues new one. */
export async function handleTokenExchange(request: Request, env: Env): Promise<Response> {
  // Validate Hub authorization (constant-time comparison to prevent timing attacks)
  if (env.HUB_SHARED_SECRET) {
    const authHeader = request.headers.get('Authorization');
    const expectedHeader = `Bearer ${env.HUB_SHARED_SECRET}`;
    const isValid = authHeader && constantTimeCompare(authHeader, expectedHeader);
    if (!isValid) {
      return Response.json(
        { error: 'unauthorized', message: 'Invalid Hub authorization' },
        { status: 401 }
      );
    }
  }

  const body = (await request.json()) as TokenExchangeRequest;

  if (!body.source_token) {
    return Response.json(
      { error: 'invalid_request', message: 'source_token is required' },
      { status: 400 }
    );
  }

  // Verify the source token
  const publicJwk = parseJwk(env.PUBLIC_KEY_JWK);
  let sourceClaims;
  try {
    sourceClaims = await verifyJwt(body.source_token, publicJwk);
  } catch {
    return Response.json(
      { error: 'invalid_token', message: 'Source token verification failed' },
      { status: 401 }
    );
  }

  // Issue new token with exchanged claims
  const ttl = env.TOKEN_TTL_SECONDS != null ? parseInt(env.TOKEN_TTL_SECONDS, 10) : 300;
  const privateKey = await importPrivateKey(env.PRIVATE_KEY_PEM);

  const payload = {
    sub: sourceClaims.sub || 'unknown',
    aud: body.audience || sourceClaims.aud || env.ISSUER,
    scope: body.scopes?.join(' ') || '',
    original_iss: sourceClaims.iss,
    exchange: true
  };

  const token = await signJwt(privateKey, payload, env.ISSUER, ttl);

  return Response.json({
    access_token: token,
    token_type: 'Bearer' as const,
    expires_in: ttl,
    scope: payload.scope || undefined
  } satisfies TokenExchangeResponse);
}
