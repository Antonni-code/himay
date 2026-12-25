import type { Request } from '@himay/schema';
import { count } from '@himay/schema/words';
import { called, finding, names, type Rule } from './page.ts';

/** What gets left in when a site is made fast, by a person or by an AI, and nobody looks at the result. */

const HOME = /^(?:localhost|.+\.localhost|127\.\d+\.\d+\.\d+|0\.0\.0\.0|\[::1?\])$/;

export const ownComputer: Rule = ({ requests, byId }) => {
  // Some security services knock on the visitor's own computer on purpose. Those are not the owner's mistake.
  const home = requests.filter(({ host, initiator }) => {
    const from = byId.get(initiator ?? '');
    return HOME.test(host) && (!from || from.owner.via === 'same-site');
  });
  const [first] = home;
  if (!first) return [];
  const places = names(home.map(({ url }) => URL.parse(url)?.host ?? 'localhost'));
  return [
    finding({
      rule: 'own-computer',
      about: '',
      certainty: 'confirmed',
      impact: 0.75,
      lens: 'calls',
      title: `The page looks for ${count(home.length, 'thing')} on the visitor's own computer.`,
      detail: `It calls ${places}. On the computer the site was made on, something answers there. Nowhere else.`,
      why: 'For you it works, so you may never notice. For everyone else, that part of the page is broken.',
      requests: home.map(({ id }) => id),
      evidence: home.map((request) => [request, 'url', request.url]),
      fix: {
        summary: 'Replace the address with the public one of the same service.',
        exact: 'Read the API address from a build-time setting, and set it for production at your host.',
        target: first.url,
        code: 'const API = import.meta.env.VITE_API_URL; // set it to your public address\nfetch(API + "/items");',
      },
      verify: 'Scan again. Nothing is asked for on localhost.',
    }),
  ];
};

/** Files that only the server for building hands out, and two helpers whose makers say not to use them live. */
const TOOLS: [name: string, is: (request: Request) => boolean][] = [
  ['Vite', ({ url }) => /\/@vite\/client(?:$|\?)|\/@react-refresh(?:$|\?)/.test(url)],
  ['Next.js', ({ url }) => /\/_next\/webpack-hmr(?:$|\?)/.test(url)],
  ['Tailwind', ({ host }) => host === 'cdn.tailwindcss.com'],
  [
    'Babel',
    ({ url, type }) => type === 'Script' && /\/@babel\/standalone\b|\/babel(?:\.min)?\.js(?:$|\?)/.test(url),
  ],
];

export const devBuild: Rule = ({ requests, facts, byId }) => {
  const seen = [
    ...requests.flatMap((request) => {
      const tool = TOOLS.find(([, is]) => is(request));
      return tool ? [{ request, tool: tool[0] }] : [];
    }),
    ...facts.flatMap(({ kind, request, detail }) => {
      const file = kind === 'dev-build' ? byId.get(request) : undefined;
      return file ? [{ request: file, tool: detail }] : [];
    }),
  ];
  const [first] = seen;
  if (!first) return [];
  return [
    finding({
      rule: 'dev-build',
      about: '',
      certainty: 'confirmed',
      impact: 0.55,
      lens: 'slow',
      title: 'A version made for building the site is online.',
      detail: `${names(seen.map(({ tool }) => tool))} say so in ${names(seen.map(({ request }) => called(request.url)))}.`,
      why: 'It is larger and slower than the finished one, and can show strangers how your site is made.',
      requests: seen.map(({ request }) => request.id),
      evidence: seen.map(({ request, tool }) => [request, 'development build', tool]),
      fix: {
        summary: 'Have your tool make the finished version, and put that one online.',
        exact:
          'Deploy the output of the production build, not the dev server, and replace in-browser compilers with a build step.',
        target: first.request.url,
        code: 'npm run build   # then publish the folder it makes, not "npm run dev"',
      },
      verify: 'Scan again. This finding is gone.',
    }),
  ];
};

/** The table in an address of a database that browsers can reach. */
const TABLES: [host: RegExp, path: RegExp][] = [
  [/\.supabase\.co$/, /\/rest\/v1\/(?!rpc\/)([\w-]+)/],
  [/\.firebaseio\.com$|\.firebasedatabase\.app$/, /^https?:\/\/[^/]+\/([\w-]+)[^?]*\.json/],
];

export const directDatabase: Rule = ({ requests }) => {
  const reads = requests.flatMap((request) => {
    if (request.status === null || request.status >= 400 || request.method === 'OPTIONS') return [];
    const known = TABLES.find(([host]) => host.test(request.host));
    const table = known?.[1].exec(request.url)?.[1];
    return table ? [{ request, table }] : [];
  });
  const [first] = reads;
  if (!first) return [];
  const tables = names(reads.map(({ table }) => `"${table}"`));
  return [
    finding({
      rule: 'direct-database',
      about: '',
      certainty: 'possible',
      impact: 0.5,
      lens: 'leaks',
      title: 'The page reads straight from your database.',
      detail: `It got an answer from ${tables} without anyone signing in. That is fine for things everyone may see. Himay did not look at what came back, and did not try anything else.`,
      why: 'The rules inside the database are the only lock. Where one is missing, anyone can read every row, not only their own.',
      requests: reads.map(({ request }) => request.id),
      evidence: reads.map(({ request, table }) => [request, 'table', table]),
      fix: {
        summary:
          'Open the settings of your database, and check for every table who may read and who may write.',
        exact:
          'Turn on row level security (Supabase) or security rules (Firebase) for every table, and allow only what a visitor needs.',
        target: `${first.request.host}, ${tables}`,
        code: first.request.host.endsWith('.supabase.co')
          ? `alter table "${first.table}" enable row level security;\ncreate policy "own rows" on "${first.table}"\n  for select using (auth.uid() = user_id);`
          : null,
      },
      verify: 'Ask your database who may read each table. Himay cannot see that from outside.',
    }),
  ];
};
