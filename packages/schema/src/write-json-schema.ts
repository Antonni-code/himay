import { readFileSync, writeFileSync } from 'node:fs';
import { z } from 'zod';
import { Report } from './report.ts';

const file = new URL('../report.schema.json', import.meta.url);
const text = `${JSON.stringify(z.toJSONSchema(Report, { target: 'draft-2020-12' }), null, 2)}\n`;

if (process.argv.includes('--check')) {
  if (readFileSync(file, 'utf8') !== text) {
    console.error('report.schema.json is out of date. Run: pnpm schema');
    process.exit(1);
  }
} else {
  writeFileSync(file, text);
}
