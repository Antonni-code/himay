import type { Fact } from '@himay/schema';
import { findKeys } from './secrets.ts';

const lineOf = (text: string, index: number): number => {
  let line = 1;
  for (let at = text.indexOf('\n'); at >= 0 && at < index; at = text.indexOf('\n', at + 1)) line++;
  return line;
};

/** What only the version for building says about itself. The version for visitors leaves these lines out. */
const WORKSHOP: [name: string, mark: RegExp][] = [
  ['React', /@license React\s+\*\s+react-dom(?:-client)?\.development\.js/],
  ['React', /Download the React DevTools for a better development experience/],
  ['Vue', /You are running a development build of Vue/],
];

/** Reads one response in memory. What it returns says which kind of thing is where, never what it says. */
export function factsIn(
  request: string,
  text: string,
  headers: Record<string, string>,
): { facts: Fact[]; values: string[] } {
  const keys = findKeys(text);
  const facts: Fact[] = keys
    .filter(({ open }) => !open)
    .map(({ kind, index }) => ({
      request,
      kind: 'exposed-key',
      detail: kind,
      line: lineOf(text, index),
    }));
  const names = Object.keys(headers).map((name) => name.toLowerCase());
  const tail = text.slice(-2000);
  const comment = /\/[/*][#@]\s*sourceMappingURL=(?!data:)\S+/.test(tail);
  if (comment || names.includes('sourcemap') || names.includes('x-sourcemap')) {
    facts.push({
      request,
      kind: 'source-map',
      detail: comment ? 'named in a comment' : 'named in a header',
      line: null,
    });
  }
  const made = WORKSHOP.find(([, mark]) => mark.test(text));
  if (made) facts.push({ request, kind: 'dev-build', detail: made[0], line: null });
  return { facts, values: keys.map((key) => key.value) };
}
