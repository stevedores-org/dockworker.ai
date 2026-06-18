import {
  handleDiscovery,
  handleHealth,
  handleJwks,
  handleMint,
  handleTokenExchange
} from './handlers.js';
import type { Env } from './types.js';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    // CORS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization',
          'Access-Control-Max-Age': '86400'
        }
      });
    }

    let response: Response;

    try {
      switch (pathname) {
        case '/.well-known/openid-configuration':
          response = handleDiscovery(env);
          break;
        case '/.well-known/jwks.json':
          response = handleJwks(env);
          break;
        case '/health':
          response = handleHealth(env);
          break;
        case '/mint':
          if (request.method !== 'POST') {
            response = Response.json({ error: 'method_not_allowed' }, { status: 405 });
            break;
          }
          response = await handleMint(request, env);
          break;
        case '/token-exchange':
          if (request.method !== 'POST') {
            response = Response.json({ error: 'method_not_allowed' }, { status: 405 });
            break;
          }
          response = await handleTokenExchange(request, env);
          break;
        default:
          response = Response.json(
            { error: 'not_found', message: `No route for ${pathname}` },
            { status: 404 }
          );
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Internal error';
      response = Response.json({ error: 'internal_error', message }, { status: 500 });
    }

    // Add CORS headers to all responses
    response.headers.set('Access-Control-Allow-Origin', '*');
    return response;
  }
} satisfies ExportedHandler<Env>;
