import type { Request } from '@himay/schema';
import { count } from '@himay/schema/words';
import { called, finding, names, type Rule } from './page.ts';

/** The page, or parts of it, travel where anyone on the way can read and change them. */
export const notEncrypted: Rule = ({ main, requests }) => {
  if (!main) return [];
  const open = requests.filter(({ url }) => /^(?:http|ws):/.test(url));
  const whole = main.url.startsWith('http:');
  if (!whole && !open.length) return [];
  const list = whole ? [main, ...open.filter((request) => request !== main)] : open;
  return [
    finding({
      rule: 'not-encrypted',
      about: '',
      certainty: 'confirmed',
      impact: whole ? 0.7 : 0.45,
      lens: 'leaks',
      title: whole
        ? 'The page is sent without encryption.'
        : `${count(open.length, 'request')} travel${open.length === 1 ? 's' : ''} without encryption.`,
      detail: 'Anyone between the visitor and the server, such as a shared Wi-Fi, can read and change it.',
      requests: list.map(({ id }) => id),
      evidence: list.map((request) => [request, 'url', request.url]),
      fix: {
        summary: whole
          ? 'Serve the site over https and send http visitors there.'
          : 'Change these addresses to https.',
        target: whole ? main.host : (list[0]?.url ?? ''),
        code: whole ? 'server {\n  listen 80;\n  return 301 https://$host$request_uri;\n}' : null,
      },
      verify: 'Scan again. Every address starts with https.',
    }),
  ];
};

const LOGIN = /sess|auth|token|jwt|login|(?:^|[._-])sid(?:$|[._-])/i;

export const weakCookie: Rule = ({ cookies, main }) => {
  if (!main) return [];
  const secure = main.url.startsWith('https:');
  const weak = cookies.filter(
    (cookie) =>
      !cookie.thirdParty &&
      LOGIN.test(cookie.name.replace(/\{\w+\}/g, '')) &&
      (!cookie.httpOnly || (secure && !cookie.secure)),
  );
  const [first] = weak;
  if (!first) return [];
  return [
    finding({
      rule: 'weak-cookie',
      about: weak
        .map(({ name }) => name.replace(/[0-9a-f]{8,}/gi, '*'))
        .sort()
        .join(','),
      certainty: 'possible',
      impact: 0.35,
      lens: 'leaks',
      title: `${count(weak.length, 'cookie')} that look${weak.length === 1 ? 's' : ''} like a login can be stolen by a script.`,
      detail: `${names(weak.map(({ name }) => name))} ${weak.length === 1 ? 'is' : 'are'} readable by every script on the page, or may travel without encryption. Himay judges by the name only.`,
      requests: [main.id],
      evidence: weak.flatMap((cookie): [Request, string, boolean][] => [
        [main, `cookies.${cookie.name}.httpOnly`, cookie.httpOnly],
        [main, `cookies.${cookie.name}.secure`, cookie.secure],
      ]),
      fix: {
        summary: 'Set login cookies with HttpOnly, Secure and SameSite.',
        target: `cookie ${first.name}`,
        code: `Set-Cookie: ${first.name}=…; Path=/; Secure; HttpOnly; SameSite=Lax`,
      },
      verify: 'Scan again. The cookie is marked HttpOnly and Secure.',
    }),
  ];
};

const WANTED: [string, string][] = [
  ['strict-transport-security', 'max-age=31536000'],
  ['x-content-type-options', 'nosniff'],
  ['referrer-policy', 'strict-origin-when-cross-origin'],
];

export const missingHeaders: Rule = ({ main }) => {
  if (!main?.status || !main.url.startsWith('https:')) return [];
  const missing = WANTED.filter(([name]) => !main.headers[name]);
  // Either header keeps other sites from putting this one in a frame.
  const policy = main.headers['content-security-policy'] ?? '';
  if (!/frame-ancestors/.test(policy) && !main.headers['x-frame-options'])
    missing.push(['content-security-policy', "frame-ancestors 'self'"]);
  if (missing.length < 2) return [];
  return [
    finding({
      rule: 'missing-headers',
      about: '',
      certainty: 'confirmed',
      impact: 0.1 + 0.03 * missing.length,
      lens: 'leaks',
      title: `${missing.length} protections browsers offer are not switched on.`,
      detail: `The page does not send ${names(
        missing.map(([name]) => name),
        4,
      )}.`,
      requests: [main.id],
      evidence: missing.map(([name]) => [main, `headers.${name}`, null]),
      fix: {
        summary: 'Send these headers with every page.',
        target: `response headers of ${main.host}`,
        code: missing.map(([name, value]) => `${name}: ${value}`).join('\n'),
      },
      verify: 'Scan again. The page sends all of them.',
    }),
  ];
};

export const sourceMap: Rule = ({ facts, byId }) => {
  const files = facts.flatMap(({ kind, request }) => {
    const file = kind === 'source-map' ? byId.get(request) : undefined;
    return file?.owner.via === 'same-site' ? [file] : [];
  });
  const [first] = files;
  if (!first) return [];
  return [
    finding({
      rule: 'source-map',
      about: '',
      certainty: 'possible',
      impact: 0.12,
      lens: 'leaks',
      title: `${count(files.length, 'file')} point${files.length === 1 ? 's' : ''} to your original source code.`,
      detail: `${names(files.map(({ url }) => called(url)))} name${files.length === 1 ? 's' : ''} a source map. If that map is on your server, anyone can read the code with its comments. Himay did not open it.`,
      requests: files.map(({ id }) => id),
      evidence: files.map((request) => [request, 'facts.kind', 'source-map']),
      fix: {
        summary: 'Upload source maps to your error tracker and leave them out of what you publish.',
        target: first.url,
        code: '// vite.config.js\nexport default { build: { sourcemap: "hidden" } };',
      },
      verify: 'Scan again. No file names a source map.',
    }),
  ];
};
