import { bindings, defineConfig, exports } from 'cf/config';
import * as entrypoint from './src/index.ts' with { type: 'cf-worker' };

/** Fits Cloudflare's free plan: no containers, no paid product. See PLAN/CLOUDFLARE.md. */
export default defineConfig({
  worker: {
    name: 'himay',
    entrypoint,
    compatibilityDate: '2026-12-17',
    workersDev: true,
    previewUrls: false,
    // Only the API runs code. Screens are files, which cost nothing.
    assets: { notFoundHandling: '404-page', runWorkerFirst: ['/api/*'] },
    observability: { enabled: true, traces: { enabled: false } },
    env: {
      BROWSER: bindings.browser(),
      /** Who answers "where does this name lead?". Local tests use a name server of their own. */
      NAMES: bindings.text(process.env.HIMAY_NAMES ?? 'https://cloudflare-dns.com/dns-query'),
    },
    exports: {
      Scan: exports.durableObject({ storage: 'sqlite' }),
      Door: exports.durableObject({ storage: 'sqlite' }),
    },
  },
});
