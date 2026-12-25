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
        ? 'The page travels unprotected.'
        : `${count(open.length, 'file')} travel${open.length === 1 ? 's' : ''} unprotected.`,
      detail:
        'Anyone between the visitor and the server, for example on the same Wi-Fi, can read and change it.',
      why: whole
        ? 'What people type here can be read on the way, and browsers call the page “Not secure”.'
        : 'Someone on the way could swap it for something harmful, and browsers may refuse to load it.',
      requests: list.map(({ id }) => id),
      evidence: list.map((request) => [request, 'url', request.url]),
      fix: {
        summary: whole
          ? 'Switch on the secure version of your site, the one that starts with https. Most hosts offer it for free.'
          : 'Use the secure address for it, the one that starts with https.',
        exact: whole
          ? 'Serve the site over https and redirect http there with a 301.'
          : 'Change these URLs to https.',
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
      title: `${count(weak.length, 'cookie')} that look${weak.length === 1 ? 's' : ''} like a login could be stolen.`,
      detail: `${names(weak.map(({ name }) => name))} ${weak.length === 1 ? 'is' : 'are'} readable by any code on the page, or may travel unprotected. Himay judges by the name only.`,
      why: 'Whoever gets a login cookie is signed in as that person, without a password.',
      requests: [main.id],
      evidence: weak.flatMap((cookie): [Request, string, boolean][] => [
        [main, `cookies.${cookie.name}.httpOnly`, cookie.httpOnly],
        [main, `cookies.${cookie.name}.secure`, cookie.secure],
      ]),
      fix: {
        summary: 'Have your server lock its login cookies, so that nothing on the page can read them.',
        exact: 'Set login cookies with HttpOnly, Secure and SameSite.',
        target: `cookie ${first.name}`,
        code: `Set-Cookie: ${first.name}=…; Path=/; Secure; HttpOnly; SameSite=Lax`,
      },
      verify: 'Scan again. This finding is gone, because the cookie is locked.',
    }),
  ];
};

const WANTED: [name: string, value: string, plain: string][] = [
  ['strict-transport-security', 'max-age=31536000', 'always use the protected address'],
  ['x-content-type-options', 'nosniff', 'never run a file that is not code'],
  ['referrer-policy', 'strict-origin-when-cross-origin', 'keep to itself which page a visitor came from'],
];

export const missingHeaders: Rule = ({ main }) => {
  if (!main?.status || !main.url.startsWith('https:')) return [];
  const missing = WANTED.filter(([name]) => !main.headers[name]);
  // Either header keeps other sites from putting this one in a frame.
  const policy = main.headers['content-security-policy'] ?? '';
  if (!/frame-ancestors/.test(policy) && !main.headers['x-frame-options'])
    missing.push([
      'content-security-policy',
      "frame-ancestors 'self'",
      'never show your page inside another site',
    ]);
  if (missing.length < 2) return [];
  return [
    finding({
      rule: 'missing-headers',
      about: '',
      certainty: 'confirmed',
      impact: 0.1 + 0.03 * missing.length,
      lens: 'leaks',
      title: `${missing.length} protections browsers offer are not switched on.`,
      detail: `The page could tell the browser to ${names(
        missing.map(([, , plain]) => plain),
        4,
      )}. It does not.`,
      why: 'Nothing is leaking. These make some tricks harder, such as a fake page that hides yours underneath.',
      requests: [main.id],
      evidence: missing.map(([name]) => [main, `headers.${name}`, null]),
      fix: {
        summary: 'Send a few extra lines with every page. Your host has a place for them.',
        exact: 'Send these response headers with every page.',
        target: `response headers of ${main.host}`,
        code: missing.map(([name, value]) => `${name}: ${value}`).join('\n'),
      },
      verify: 'Scan again. This finding is gone.',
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
      title: `${count(files.length, 'file')} point${files.length === 1 ? 's' : ''} to your original code.`,
      detail: `Found in ${names(files.map(({ url }) => called(url)))}. If the original is on your server, anyone can read it with its comments. Himay did not open it.`,
      why: 'It makes it easier to study your site for weak spots, and no visitor needs it.',
      requests: files.map(({ id }) => id),
      evidence: files.map((request) => [request, 'facts.kind', 'source-map']),
      fix: {
        summary: 'Leave the original code out of what you publish.',
        exact: 'Upload source maps to your error tracker and do not deploy the .map files.',
        target: first.url,
        code: '// vite.config.js\nexport default { build: { sourcemap: "hidden" } };',
      },
      verify: 'Scan again. No file points to the original code.',
    }),
  ];
};
