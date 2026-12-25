import { readFile } from 'node:fs/promises';
import { expect, test } from 'vitest';
import { LINES } from '../app/mark.tsx';

test('the logo in the tab and the logo on the page are the same drawing', async () => {
  const file = await readFile(new URL('../public/himay.svg', import.meta.url), 'utf8');
  for (const line of LINES) expect(file).toContain(`d="${line}"`);
});
