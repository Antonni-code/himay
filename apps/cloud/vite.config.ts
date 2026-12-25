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

/** A page to try Himay on, once it is online: /check/heavy asks for 3,000 pictures. */
const heavy: Plugin = {
  name: 'himay-heavy-page',
  applyToEnvironment: ({ name }) => name === 'client',
  generateBundle() {
    const pictures = Array.from({ length: 3000 }, (_, i) => `<img src="dot.svg?${i}" alt="">`).join('');
    const page = `<!doctype html><title>3,000 pictures</title>${pictures}`;
    const dot = '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>';
    this.emitFile({ type: 'asset', fileName: 'check/heavy.html', source: page });
    this.emitFile({ type: 'asset', fileName: 'check/dot.svg', source: dot });
  },
};

/** The screens are built by Next first and copied as they are. */
export default defineConfig({ plugins: [cloudflare(), headers, heavy], publicDir: '../web/out' });
