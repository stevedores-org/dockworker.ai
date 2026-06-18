import { describe, expect, it } from 'vitest';
import worker from '../src/index.js';
import type { Env } from '../src/types.js';

/* eslint-disable @typescript-eslint/no-explicit-any */

function makeEnv(): Env {
  return {
    PRIVATE_KEY_PEM: 'fake-pem',
    PUBLIC_KEY_JWK: JSON.stringify({ kty: 'RSA', n: 'test', e: 'AQAB' }),
    ISSUER: 'https://test.automationhub.local',
    TOKEN_TTL_SECONDS: '60',
    CACHE_TTL_SECONDS: '120'
  };
}

describe('worker routing', () => {
  it('GET /.well-known/openid-configuration returns discovery', async () => {
    const req = new Request('https://test/.well-known/openid-configuration');
    const res = await worker.fetch(req, makeEnv());
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.issuer).toBe('https://test.automationhub.local');
  });

  it('GET /.well-known/jwks.json returns keys', async () => {
    const req = new Request('https://test/.well-known/jwks.json');
    const res = await worker.fetch(req, makeEnv());
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.keys).toHaveLength(1);
  });

  it('GET /health returns status', async () => {
    const req = new Request('https://test/health');
    const res = await worker.fetch(req, makeEnv());
    expect(res.status).toBe(200);
  });

  it('returns 404 for unknown routes', async () => {
    const req = new Request('https://test/unknown');
    const res = await worker.fetch(req, makeEnv());
    expect(res.status).toBe(404);
    const body = (await res.json()) as any;
    expect(body.error).toBe('not_found');
  });

  it('returns 405 for GET /mint', async () => {
    const req = new Request('https://test/mint');
    const res = await worker.fetch(req, makeEnv());
    expect(res.status).toBe(405);
  });

  it('returns 405 for GET /token-exchange', async () => {
    const req = new Request('https://test/token-exchange');
    const res = await worker.fetch(req, makeEnv());
    expect(res.status).toBe(405);
  });

  it('handles CORS preflight', async () => {
    const req = new Request('https://test/health', { method: 'OPTIONS' });
    const res = await worker.fetch(req, makeEnv());
    expect(res.status).toBe(204);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(res.headers.get('Access-Control-Allow-Methods')).toContain('POST');
  });

  it('adds CORS headers to all responses', async () => {
    const req = new Request('https://test/health');
    const res = await worker.fetch(req, makeEnv());
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
  });
});
