import { createHash } from 'node:crypto';
import { globSync, readFileSync } from 'node:fs';
import { cloudflare } from '@cloudflare/vite-plugin';
import { defineConfig, type Plugin } from 'vite';
import { HEADERS, policy } from '../web/headers.ts';

const SCREENS = '../web/out';

/** The screens are finished files here, so only the scripts that are in them now may run, and no other. */
function known(): string {
  const pages = globSync(`${SCREENS}/**/*.html`).map((file) => readFileSync(file, 'utf8'));
  const scripts = pages.flatMap((page) => [
    ...page.matchAll(/<script(?![^>]*\ssrc=)[^>]*>(.*?)<\/script>/gs),
  ]);
  const marks = scripts.map(([, code = '']) => createHash('sha256').update(code).digest('base64'));
  return [...new Set(marks)].map((mark) => `'sha256-${mark}'`).join(' ');
}

/** Cloudflare reads the headers for files from a file named _headers. */
const headers: Plugin = {
  name: 'himay-headers',
  applyToEnvironment: ({ name }) => name === 'client',
  generateBundle() {
    const inline = known();
    if (!inline) throw new Error('Build the screens first.');
    const all = { ...HEADERS, 'content-security-policy': policy(inline) };
    const lines = Object.entries(all).map(([name, value]) => `  ${name}: ${value}`);
    // Cloudflare drops longer lines without a word.
    if (lines.some((line) => line.length > 2000)) throw new Error('A header is too long for Cloudflare.');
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
export default defineConfig({ plugins: [cloudflare(), headers, heavy], publicDir: SCREENS });
