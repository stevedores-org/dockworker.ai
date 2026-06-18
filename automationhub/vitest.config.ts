import { defineWorkersConfig } from '@cloudflare/vitest-pool-workers/config';

export default defineWorkersConfig({
  test: {
    poolOptions: {
      workers: {
        wrangler: { configPath: './wrangler.toml' },
        miniflare: {
          bindings: {
            ISSUER: 'https://test.automationhub.local',
            TOKEN_TTL_SECONDS: '60',
            CACHE_TTL_SECONDS: '120'
          }
        }
      }
    }
  }
});
