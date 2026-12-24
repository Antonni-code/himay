import { cloudflare } from '@cloudflare/vite-plugin';
import { defineConfig, type Plugin } from 'vite';
import { HEADERS } from '../web/headers.ts';

/** Cloudflare reads the headers for files from a file named _headers. */
const headers: Plugin = {
  name: 'himay-headers',
  applyToEnvironment: ({ name }) => name === 'client',
  generateBundle() {
    const lines = Object.entries(HEADERS).map(([name, value]) => `  ${name}: ${value}`);
    this.emitFile({ type: 'asset', fileName: '_headers', source: `/*\n${lines.join('\n')}\n` });
  },
};

/** The screens are built by Next first and copied as they are. */
export default defineConfig({ plugins: [cloudflare(), headers], publicDir: '../web/out' });
