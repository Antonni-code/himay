/** Shapes of keys that give access to something. Publishable keys, such as Stripe's pk_, are left out on purpose. */
const SHAPES: [kind: string, shape: RegExp][] = [
  // With its body: code that reads keys often holds the first line alone, and that is no leak.
  [
    'private key',
    /-----BEGIN (?:[A-Z]{2,10} )?PRIVATE KEY-----(?:\\[rn]|\s)*[0-9A-Za-z+/]{32}(?:\\[rn]|[\s0-9A-Za-z+/=])*/g,
  ],
  ['AWS access key', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g],
  ['Stripe secret key', /\b[sr]k_(?:live|test)_[0-9A-Za-z]{16,200}/g],
  ['GitHub token', /\b(?:gh[pousr]_[0-9A-Za-z]{36,255}|github_pat_[0-9A-Za-z_]{40,255})/g],
  ['Slack token', /\bxox[abeoprs]-[0-9A-Za-z-]{10,250}/g],
  ['Slack webhook', /hooks\.slack\.com\/services\/T[0-9A-Z]{6,14}\/B[0-9A-Z]{6,14}\/[0-9A-Za-z]{20,32}/g],
  ['Anthropic key', /\bsk-ant-[0-9A-Za-z_-]{20,200}/g],
  ['OpenAI key', /\bsk-(?:proj-|svcacct-)?[0-9A-Za-z_-]{32,200}/g],
  ['SendGrid key', /\bSG\.[0-9A-Za-z_-]{22}\.[0-9A-Za-z_-]{43}/g],
  ['npm token', /\bnpm_[0-9A-Za-z]{36}\b/g],
  ['Google API key', /\bAIza[0-9A-Za-z_-]{35}/g],
  ['signed token', /\beyJ[0-9A-Za-z_-]{8,4000}\.eyJ[0-9A-Za-z_-]{8,8000}\.[0-9A-Za-z_-]{8,2000}/g],
];

export type Key = { kind: string; index: number; value: string };

/** The values stay in this process. Callers keep the kind and the line, then drop the rest. */
export function findKeys(text: string): Key[] {
  const found: Key[] = [];
  for (const [kind, shape] of SHAPES) {
    for (const match of text.matchAll(shape)) {
      const overlaps = found.some(
        (key) => match.index < key.index + key.value.length && match.index + match[0].length > key.index,
      );
      if (!overlaps) found.push({ kind, index: match.index, value: match[0] });
      if (found.length >= 50) return found;
    }
  }
  return found;
}

export const replaceKeys = (text: string): string =>
  SHAPES.reduce((masked, [, shape]) => masked.replace(shape, '{token}'), text);
