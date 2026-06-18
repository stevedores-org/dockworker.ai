import { describe, expect, it } from 'vitest';
import {
  handleDiscovery,
  handleHealth,
  handleJwks,
  handleMint,
  handleTokenExchange
} from '../src/handlers.js';
import type { Env } from '../src/types.js';

/* eslint-disable @typescript-eslint/no-explicit-any */

function makeEnv(overrides: Partial<Env> = {}): Env {
  return {
    PRIVATE_KEY_PEM: overrides.PRIVATE_KEY_PEM || '',
    PUBLIC_KEY_JWK: overrides.PUBLIC_KEY_JWK || '{"kty":"RSA"}',
    ISSUER: overrides.ISSUER || 'https://test.automationhub.local',
    TOKEN_TTL_SECONDS: overrides.TOKEN_TTL_SECONDS || '60',
    CACHE_TTL_SECONDS: overrides.CACHE_TTL_SECONDS || '120',
    HUB_SHARED_SECRET: overrides.HUB_SHARED_SECRET
  };
}

describe('handleDiscovery', () => {
  it('returns OIDC discovery document', async () => {
    const env = makeEnv();
    const res = handleDiscovery(env);
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.issuer).toBe('https://test.automationhub.local');
    expect(body.jwks_uri).toBe('https://test.automationhub.local/.well-known/jwks.json');
    expect(body.token_endpoint).toBe('https://test.automationhub.local/token-exchange');
    expect(body.grant_types_supported).toContain('urn:ietf:params:oauth:grant-type:token-exchange');
  });

  it('sets cache-control header', () => {
    const res = handleDiscovery(makeEnv());
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=3600');
  });
});

describe('handleJwks', () => {
  it('returns JWKS with kid and alg', async () => {
    const env = makeEnv({
      PUBLIC_KEY_JWK: JSON.stringify({ kty: 'RSA', n: 'test', e: 'AQAB' })
    });
    const res = handleJwks(env);
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.keys).toHaveLength(1);
    expect(body.keys[0].kid).toBe('automationhub-1');
    expect(body.keys[0].alg).toBe('RS256');
    expect(body.keys[0].use).toBe('sig');
    expect(body.keys[0].kty).toBe('RSA');
  });
});

describe('handleHealth', () => {
  it('returns healthy when keys are configured', async () => {
    const env = makeEnv({
      PRIVATE_KEY_PEM: 'fake-pem',
      PUBLIC_KEY_JWK: '{"kty":"RSA"}'
    });
    const res = handleHealth(env);
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.status).toBe('healthy');
    expect(body.version).toBe('0.1.0');
    expect(body.checks.signing_key).toBe(true);
    expect(body.checks.issuer_configured).toBe(true);
  });

  it('returns degraded (503) when keys missing', async () => {
    const env = makeEnv({ PRIVATE_KEY_PEM: '', PUBLIC_KEY_JWK: '' });
    const res = handleHealth(env);
    expect(res.status).toBe(503);
    const body = (await res.json()) as any;
    expect(body.status).toBe('degraded');
  });
});

describe('handleMint', () => {
  it('rejects missing sub/aud', async () => {
    const req = new Request('https://test/mint', {
      method: 'POST',
      body: JSON.stringify({ sub: '' }),
      headers: { 'Content-Type': 'application/json' }
    });
    const res = await handleMint(req, makeEnv());
    expect(res.status).toBe(400);
    const body = (await res.json()) as any;
    expect(body.error).toBe('missing_fields');
  });
});

describe('handleTokenExchange', () => {
  it('rejects missing source_token', async () => {
    const req = new Request('https://test/token-exchange', {
      method: 'POST',
      body: JSON.stringify({}),
      headers: { 'Content-Type': 'application/json' }
    });
    const res = await handleTokenExchange(req, makeEnv());
    expect(res.status).toBe(400);
    const body = (await res.json()) as any;
    expect(body.error).toBe('invalid_request');
  });

  it('rejects invalid hub authorization', async () => {
    const env = makeEnv({ HUB_SHARED_SECRET: 'secret-123' });
    const req = new Request('https://test/token-exchange', {
      method: 'POST',
      body: JSON.stringify({ source_token: 'tok' }),
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer wrong'
      }
    });
    const res = await handleTokenExchange(req, env);
    expect(res.status).toBe(401);
    const body = (await res.json()) as any;
    expect(body.error).toBe('unauthorized');
  });

  it('allows request when no hub secret configured', async () => {
    const env = makeEnv({ HUB_SHARED_SECRET: undefined });
    const req = new Request('https://test/token-exchange', {
      method: 'POST',
      body: JSON.stringify({ source_token: 'invalid-jwt' }),
      headers: { 'Content-Type': 'application/json' }
    });
    const res = await handleTokenExchange(req, env);
    expect(res.status).toBe(401);
    const body = (await res.json()) as any;
    expect(body.error).toBe('invalid_token');
  });
});
