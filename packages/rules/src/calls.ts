import type { Request } from '@himay/schema';
import { count, size, time } from '@himay/schema/words';
import { called, clamp, finding, group, names, type Rule, steady, sum } from './page.ts';

const DELIVERY = new Set(['cdn', 'hosting']);

export const outsideWeight: Rule = ({ outside, total }) => {
  const guests = outside.filter(({ owner }) => !DELIVERY.has(owner.category ?? ''));
  const all = sum(guests);
  const share = total ? all / total : 0;
  if (all < 300_000 || share < 0.25) return [];
  const owners = [...group(guests, ({ owner }) => owner.name)].sort((a, b) => sum(b[1]) - sum(a[1]));
  const heaviest = owners.slice(0, 3).map(([name, list]) => `${name} (${size(sum(list))})`);
  const files = owners.flatMap(([, list]) => [...list].sort((a, b) => b.bytes - a.bytes));
  return [
    finding({
      rule: 'outside-weight',
      about: '',
      certainty: 'confirmed',
      impact: 0.2 + 0.5 * share + 0.1 * clamp(all / 3e6),
      lens: 'calls',
      title: `Outside services bring ${Math.round(share * 100)}% of the page's weight.`,
      detail: `${count(guests.length, 'file')} from ${count(owners.length, 'service')} weigh ${size(all)} of ${size(total)}. The heaviest: ${heaviest.join(', ')}.`,
      why: 'Visitors wait for things you did not make and cannot speed up. When one of them has a bad day, so has your page.',
      requests: files.map(({ id }) => id),
      evidence: files.map((request) => [request, 'bytes', request.bytes]),
      fix: {
        summary: 'Load each one when someone uses it, and remove what nobody uses.',
        exact:
          'Load each third-party script on first use instead of on page load, and delete the unused ones.',
        target: owners[0]?.[0] ?? '',
        code: 'const load = (src) =>\n  document.head.append(Object.assign(document.createElement("script"), { src, async: true }));\nchatButton.addEventListener("click", () => load(CHAT_URL), { once: true });',
      },
      verify: 'Scan again. Services that are only needed on demand no longer load with the page.',
    }),
  ];
};

const quiet = ({ type, method, fromCache, redirectTo }: Request) =>
  /^(?:Preflight|Ping|WebSocket|EventSource|Document|Image)$/.test(type) ||
  method !== 'GET' ||
  fromCache ||
  redirectTo !== null;

const isData = (request?: Request) => /^(?:Fetch|XHR)$/.test(request?.type ?? '');

export const repeatedRequest: Rule = ({ requests }) =>
  [
    ...group(
      requests.filter((request) => !quiet(request)),
      ({ method, url }) => `${method} ${url}`,
    ).values(),
  ]
    // Values are masked, so two addresses that look the same may have asked for different things.
    .map((list) => ({ list, sure: !/=\{|\/\{/.test(list[0]?.url ?? '') }))
    .filter(({ list, sure }) => (sure ? list.length > 1 : list.length > 3 && isData(list[0])))
    .map(({ list, sure }) => {
      const [first] = list as [Request];
      return finding({
        rule: 'repeated-request',
        about: steady(first.url),
        certainty: sure ? 'confirmed' : 'possible',
        impact: 0.12 + 0.3 * clamp((list.length - 1) / 10) + 0.2 * clamp(sum(list.slice(1)) / 1e6),
        lens: 'calls',
        title: `${called(first.url)} is asked for ${list.length} times.`,
        detail: `Every ask is a new trip to ${first.host}. ${sure ? 'The address is the same each time.' : 'The address has the same shape each time; Himay does not keep the values in it.'}`,
        why: 'The page waits again for an answer it already had, and your server does the same work twice.',
        requests: list.map(({ id }) => id),
        evidence: list.map((request) => [request, 'timing.asked', request.timing.asked]),
        fix: {
          summary: 'Ask once and share the answer between the parts of the page that need it.',
          exact: 'Keep the promise of the first fetch and hand it to every caller.',
          target: first.url,
          code: 'let asked;\nexport const getItems = () => (asked ??= fetch(url).then((answer) => answer.json()));',
        },
        verify: 'Scan again. The address appears once.',
      });
    });

/** Same kind, same size to the byte, another address: almost always the same file. */
export const duplicateFile: Rule = ({ requests }) =>
  [
    ...group(
      requests.filter(
        ({ type, decodedBytes, status }) =>
          /^(?:Script|Stylesheet|Image|Font)$/.test(type) && status === 200 && decodedBytes > 3000,
      ),
      ({ type, decodedBytes }) => `${type} ${decodedBytes}`,
    ).values(),
  ]
    .map((list) => [...group(list, ({ url }) => url).values()].map(([one]) => one as Request))
    .filter((list) => list.length > 1)
    .map((list) => {
      const [first] = list as [Request];
      const extra = sum(list.slice(1));
      return finding({
        rule: 'duplicate-file',
        about: steady(first.url),
        certainty: 'possible',
        impact: 0.1 + 0.4 * clamp(extra / 1e6),
        lens: 'calls',
        title: `${list.length} files look like copies of one.`,
        detail: `${names(list.map(({ url }) => called(url)))} have the same type and exactly the same size, ${size(first.decodedBytes)}.`,
        why: 'Visitors download the same thing more than once, and it is easy to change one copy and forget the other.',
        requests: list.map(({ id }) => id),
        evidence: list.map((request) => [request, 'decodedBytes', request.decodedBytes]),
        fix: {
          summary: 'Keep one file and use it everywhere.',
          exact:
            'Point every reference at one URL, and check the bundler for a package that is included twice.',
          target: first.url,
          code: null,
        },
        verify: 'Scan again. Only one file of this type and size is loaded.',
      });
    });

export const brokenRequest: Rule = ({ requests, main }) => {
  const broken = requests.filter(
    (request) =>
      request !== main && request.status !== null && [404, 410, 500, 502, 504].includes(request.status),
  );
  const [first] = broken;
  if (!first) return [];
  return [
    finding({
      rule: 'broken-request',
      about: '',
      certainty: 'confirmed',
      impact: 0.25 + 0.3 * clamp(broken.length / 10),
      lens: 'calls',
      title: `${count(broken.length, 'file')} the page asks for ${broken.length === 1 ? 'is' : 'are'} missing or broken.`,
      detail: `${names(broken.map(({ url }) => called(url)))} did not arrive. The first was asked for after ${time(first.timing.asked)}.`,
      why: 'Something on the page may not show or not work, and nobody tells the visitor.',
      requests: broken.map(({ id }) => id),
      evidence: broken.map((request) => [request, 'status', request.status]),
      fix: {
        summary: 'Correct the address, or remove the place that asks for it.',
        exact: `Fix or delete the reference. The server answered ${names(broken.map(({ status }) => `${status}`))}.`,
        target: first.url,
        code: null,
      },
      verify: 'Scan again. Everything the page asks for arrives.',
    }),
  ];
};
