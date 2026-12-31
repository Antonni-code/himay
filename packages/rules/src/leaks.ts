import type { Request } from '@himay/schema';
import { count } from '@himay/schema/words';
import { clamp, finding, group, nameIn, names, type Rule, steady } from './page.ts';

const PERSONAL = { email: 'An email address', phone: 'A phone number' } as const;
/** Kinds of key that are meant to be seen by browsers in many products. */
const OFTEN_PUBLIC = new Set(['Google API key', 'signed token']);
/** Two kinds of secret do more harm than the rest, and it is worth saying which. */
const AI = /^(?:Anthropic|OpenAI|OpenRouter|Groq|xAI|Hugging Face|Replicate|Perplexity) /;
const DATABASE = /^(?:Supabase|database) /;
const harm = (kind: string): string =>
  DATABASE.test(kind)
    ? 'It opens your whole database and ignores every rule in it. Whoever has it can read, change or delete everything.'
    : AI.test(kind)
      ? 'Strangers can run their own AI on your bill, until your limit is reached. Programs search the web for such keys all day.'
      : 'With a secret key, strangers can act as you: read data, spend money or send messages. Programs search the web for such keys all day.';
const PLAIN: Record<string, string> = { 'signed token': 'a sign-in pass' };

export const exposedKey: Rule = (page) =>
  [
    ...group(
      page.facts.filter(({ kind }) => kind === 'exposed-key'),
      ({ request, detail }) => `${request} ${detail}`,
    ).values(),
  ].flatMap(([fact]) => {
    const request = page.byId.get(fact?.request ?? '');
    if (!fact || !request) return [];
    const maybe = OFTEN_PUBLIC.has(fact.detail);
    const where = nameIn(page, request);
    return [
      finding({
        rule: 'exposed-key',
        about: `${fact.detail}:${steady(request.url)}`,
        certainty: maybe ? 'possible' : 'confirmed',
        impact: maybe ? 0.4 : 1,
        lens: 'leaks',
        title: maybe
          ? `A key is readable in ${where}: ${PLAIN[fact.detail] ?? fact.detail}.`
          : `Anyone can read a secret in ${where}: ${fact.detail}.`,
        detail: `${fact.line === null ? '' : `It is on line ${fact.line}. `}${maybe ? 'Some keys of this kind are meant to be public. Check that it only works from your own site.' : 'Everyone who opens the page can copy and use it.'} Himay keeps the place, not the value.`,
        why: maybe
          ? 'If it works from anywhere, strangers can use it, and you may get the bill.'
          : harm(fact.detail),
        requests: [request.id],
        evidence: [
          [request, 'facts.detail', fact.detail],
          [request, 'facts.line', fact.line],
        ],
        fix: {
          summary: maybe
            ? 'At the service the key belongs to, allow it on your own site only.'
            : 'Cancel this key now at the service it belongs to, because it has been public. Make a new one and keep it on your server, never in the page.',
          exact: maybe
            ? 'Restrict the key to your domain and to the APIs it needs.'
            : 'Revoke and rotate the key, call the service from the server, and read the new key from an environment variable.',
          target: `${request.url}${fact.line === null ? '' : `, line ${fact.line}`}`,
          code: maybe
            ? null
            : '// server only\nconst answer = await fetch(SERVICE_URL, {\n  headers: { authorization: "Bearer " + process.env.SERVICE_KEY },\n});',
        },
        verify: 'Scan again. No file holds a key of this kind.',
      }),
    ];
  });

export const personalData: Rule = ({ outside }) =>
  (['email', 'phone'] as const).flatMap((kind) => {
    const carriers = outside.filter(({ sent }) => sent.some((value) => value.kind === kind));
    const [first] = carriers;
    if (!first) return [];
    const values = carriers.flatMap((request) =>
      request.sent.filter((value) => value.kind === kind).map((value) => ({ request, ...value })),
    );
    const open = values.find(({ place }) => place !== 'body');
    const field = (open ?? values[0])?.name ?? kind;
    return [
      finding({
        rule: 'personal-data',
        about: kind,
        certainty: 'confirmed',
        impact: 0.95,
        lens: 'leaks',
        title: `${PERSONAL[kind]} is sent to ${names(carriers.map(({ owner }) => owner.name))}.`,
        detail: `It leaves while the page loads, before anyone clicks anything${open ? ', and travels inside a web address, which servers often write down' : ''}.`,
        why: 'Visitors were not asked. In many countries, passing on personal data without a good reason is against the law.',
        requests: carriers.map(({ id }) => id),
        evidence: values.map(({ request, name, place, kind: what }) => [
          request,
          `sent.${place}.${name}`,
          what,
        ]),
        fix: {
          summary:
            'Stop sending it. If the service must recognise people, send a random number that means nothing elsewhere, and only after they agreed.',
          exact: `Remove "${field}" from what is passed to this service. If it needs an id, use a random one, after consent.`,
          target: `"${field}" in calls to ${first.host}`,
          code: `const { ${/^[a-z_$][\w$]*$/i.test(field) ? field : `"${field}"`}: _, ...safe } = data;\nsend(safe);`,
        },
        verify: `Scan again. Nothing that goes to another company carries ${kind === 'email' ? 'an email address' : 'a phone number'}.`,
      }),
    ];
  });

/** Long random values are everywhere in addresses, mostly versions. The name says which ones may stand for a person. */
const PERSONAL_NAME = /id$|sess|auth|tok|key|sig|user|visit|client|secret|pass/i;
const isTelling = ({ kind, place, name }: Request['sent'][number]) =>
  kind === 'token' && place === 'query' && PERSONAL_NAME.test(name);

export const tokenInAddress: Rule = ({ outside }) => {
  const carriers = outside.filter(({ sent }) => sent.some(isTelling));
  const [first] = carriers;
  if (!first) return [];
  const fields = carriers.flatMap((request) =>
    request.sent
      .filter(isTelling)
      .map(({ name }): [Request, string, string] => [request, `sent.query.${name}`, 'token']),
  );
  return [
    finding({
      rule: 'token-in-address',
      about: '',
      certainty: 'possible',
      impact: 0.35 + 0.15 * clamp(carriers.length / 20),
      lens: 'leaks',
      title: `Long secret-looking values travel in addresses to ${names(carriers.map(({ owner }) => owner.name))}.`,
      detail: `${count(carriers.length, 'call')} ${carriers.length === 1 ? 'carries' : 'carry'} one, under names such as ${names(fields.map(([, field]) => field.replace('sent.query.', '')))}. Himay cannot tell a visitor's session from a harmless code, but servers write addresses down.`,
      why: 'If one of them stands for a signed-in visitor, whoever reads it there may be able to act as that person.',
      requests: carriers.map(({ id }) => id),
      evidence: fields,
      fix: {
        summary: 'If a value stands for a person, send it inside the message instead of in the address.',
        exact:
          'Send values that identify a person or a session in the request body, not in the query string.',
        target: `query of calls to ${first.host}`,
        code: 'fetch(url, { method: "POST", body: JSON.stringify({ session }) });',
      },
      verify: 'Scan again. No address sent to another company holds a long random value.',
    }),
  ];
};

const TRACKING = new Set(['ad', 'analytics', 'marketing', 'social']);

export const trackerBeforeChoice: Rule = ({ outside }) => {
  const calls = outside.filter(({ owner }) => TRACKING.has(owner.category ?? ''));
  const owners = [...new Set(calls.map(({ owner }) => owner.name))];
  if (!calls.length) return [];
  return [
    finding({
      rule: 'tracker-before-choice',
      about: '',
      certainty: 'possible',
      impact: 0.35 + 0.2 * clamp(owners.length / 10),
      lens: 'leaks',
      title: `${names(owners)} ${owners.length === 1 ? 'hears' : 'hear'} about the visit before anyone agrees.`,
      detail: `${count(calls.length, 'call')} left while no choice had been made: Himay never clicks a cookie banner. Whether you need a yes first depends on where your visitors live and what each service stores.`,
      why: 'In the EU and other places, many of these services may only start after a visitor says yes.',
      requests: calls.map(({ id }) => id),
      evidence: calls.map((request) => [request, 'owner.category', request.owner.category ?? null]),
      fix: {
        summary: 'Start advertising and visitor counting only after the visitor said yes.',
        exact: 'Load these tags from the callback of your consent tool, not from the page itself.',
        target: owners.join(', '),
        code: 'consent.onYes("analytics", () =>\n  document.head.append(Object.assign(document.createElement("script"), { src: TAG_URL, async: true })));',
      },
      verify: 'Scan again. None of these services is called while the page loads.',
    }),
  ];
};

export const hiddenService: Rule = ({ outside, main }) => {
  const site = main?.host.split('.').slice(-2).join('.') ?? '';
  const hidden = outside.filter(({ owner, host }) => owner.via === 'dns-alias' && host.endsWith(site));
  return [...group(hidden, ({ host }) => host)].flatMap(([host, list]) => {
    const [first] = list as [Request];
    return [
      finding({
        rule: 'hidden-service',
        about: host,
        certainty: 'confirmed',
        impact: 0.4,
        lens: 'leaks',
        title: `${first.owner.name} runs under your own name.`,
        detail: `${host} looks like part of this site, but it leads to ${first.owner.alias}. Browsers take it for you, so it can receive your cookies.`,
        why: 'Visitors cannot see that another company is listening, and a login cookie could end up there.',
        requests: list.map(({ id }) => id),
        evidence: list.map((request) => [request, 'owner.alias', request.owner.alias ?? null]),
        fix: {
          summary: 'Name the service in your privacy notice, and keep login cookies away from it.',
          exact: 'Set login cookies without a Domain attribute. The __Host- prefix enforces that.',
          target: `DNS record of ${host}`,
          code: 'Set-Cookie: __Host-session=…; Path=/; Secure; HttpOnly; SameSite=Lax',
        },
        verify: `Scan again. ${host} is gone, or listed as intended.`,
      }),
    ];
  });
};
