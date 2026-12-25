import type { Request } from '@himay/schema';
import { count, time } from '@himay/schema/words';
import { called, clamp, finding, names, type Rule, src } from './page.ts';

/** Files in the head that keep the screen empty. */
export const blankScreen: Rule = ({ requests, vitals, arrived, byId }) => {
  const paint = vitals?.fcp;
  if (!paint) return [];
  const held = requests.filter(({ renderBlocking, timing }) => renderBlocking && timing.asked < paint);
  const first = held[0];
  const done = Math.min(paint, Math.max(0, ...held.map(({ timing }) => timing.end ?? paint)));
  if (!first || done - arrived < 300) return [];
  const nested = held.filter(({ initiator, type }) => {
    const parent = byId.get(initiator ?? '');
    return type === 'Stylesheet' && parent?.type === 'Stylesheet';
  });
  const script = held.find(({ type }) => type === 'Script');
  const link = nested.map((sheet) => `<link rel="stylesheet" href="${src(sheet)}">`);
  const chain = nested.length
    ? ` ${names(nested.map(src))} ${nested.length === 1 ? 'is' : 'are'} only mentioned inside another file, so they load one after the other.`
    : '';
  return [
    finding({
      rule: 'blank-screen',
      about: '',
      certainty: 'confirmed',
      impact: 0.3 + 0.6 * clamp((done - arrived) / 3000),
      lens: 'slow',
      title: `Nothing shows on screen for ${time(paint)}.`,
      detail: `The page itself is there after ${time(arrived)}. Then the browser has to wait for ${count(held.length, 'file')} before it may show anything: ${names(held.map(src))}.${chain}`,
      why: 'Visitors look at an empty screen, and some leave before they have seen anything.',
      requests: held.map(({ id }) => id),
      evidence: held.map((request) => [request, 'timing.end', request.timing.end]),
      fix: {
        summary: script
          ? 'Let the page show itself first, and load its code beside it.'
          : nested.length
            ? 'Load the design files at the same time instead of one after the other.'
            : 'Give the page the few design rules its first screen needs, and load the rest after it.',
        exact: [
          script && 'Load scripts with defer.',
          nested.length > 0 && 'Replace @import with one <link> per stylesheet, so they load in parallel.',
          !script &&
            !nested.length &&
            'Inline the critical CSS and load the rest without blocking the first paint.',
        ]
          .filter(Boolean)
          .join(' '),
        target: script ? `script[src*="${src(script)}"]` : `link[href*="${src(first)}"]`,
        code:
          [script && `<script src="${src(script)}" defer></script>`, ...link].filter(Boolean).join('\n') ||
          null,
      },
      verify: 'Scan again. Fewer files hold the page back, and something shows sooner.',
    }),
  ];
};

/** The largest picture, when something other than its own size makes it late. */
export const lateMainPicture: Rule = ({ vitals, byId, pictures, arrived }) => {
  const request = byId.get(vitals?.lcpRequest ?? '');
  const lcp = vitals?.lcp ?? 0;
  if (request?.type !== 'Image' || lcp < 1200) return [];
  const use = pictures.find((picture) => picture.request === request.id);
  const { asked, firstByte, end } = request.timing;
  const wait = (firstByte ?? asked) - asked;
  const late = asked - arrived;
  const name = src(request);
  const shown = lcp - (end ?? lcp);
  const why = use?.lazy
    ? 'It is marked as something that can wait.'
    : late > 400
      ? `The browser only learns about it ${time(late)} after the page arrived.`
      : wait > 400 && use?.priority !== 'high'
        ? `The browser asked for it at ${time(asked)}, then waited ${time(wait)} for an answer.`
        : shown > 700
          ? `It had arrived at ${time(end ?? 0)}. Something else kept it off the screen for ${time(shown)} more, most often code or an animation.`
          : null;
  if (!why) return [];
  const preload = `<link rel="preload" as="image" href="${name}" fetchpriority="high">`;
  const image = `<img src="${name}" fetchpriority="high" alt="…">`;
  return [
    finding({
      rule: 'late-main-picture',
      about: '',
      certainty: 'confirmed',
      impact: 0.3 + 0.6 * clamp((lcp - 1000) / 4000),
      lens: 'slow',
      title: `The main picture takes ${time(lcp)} to appear.`,
      detail: `${called(request.url)} is the largest thing on the first screen. ${why}`,
      why: 'It is usually what people came to see. Until it is there, the page feels unfinished.',
      requests: [request.id],
      evidence: [
        [request, 'vitals.lcp', lcp],
        [request, 'timing.asked', asked],
        [request, 'timing.firstByte', firstByte],
        [request, 'timing.end', end],
      ],
      fix: {
        summary: use?.lazy
          ? 'Tell the browser that this one picture may not wait.'
          : late > 400
            ? 'Name the picture at the very start of the page, so the browser finds it at once.'
            : wait > 400
              ? 'Tell the browser that this picture comes first.'
              : 'Put the picture in the page itself, visible from the start.',
        exact: use?.lazy
          ? 'Remove loading="lazy" from this image and set fetchpriority="high".'
          : late > 400
            ? 'Preload the image in the <head>.'
            : wait > 400
              ? 'Set fetchpriority="high" on this image.'
              : 'Render the image in the HTML, not from a script, and do not fade it in.',
        target: `img[src*="${name}"]`,
        code: !use?.lazy && late > 400 ? preload : image,
      },
      verify: 'Scan again. The main picture appears sooner.',
    }),
  ];
};

/** Scripts that keep the page from answering a tap. */
export const frozenPage: Rule = ({ vitals, requests, main }) => {
  const tbt = vitals?.tbt ?? 0;
  if (tbt < 300 || !main) return [];
  const scripts = requests
    .filter(({ type }) => type === 'Script')
    .sort((a, b) => b.decodedBytes - a.decodedBytes)
    .slice(0, 5);
  return [
    finding({
      rule: 'frozen-page',
      about: '',
      certainty: 'possible',
      impact: 0.25 + 0.5 * clamp(tbt / 2500),
      lens: 'slow',
      title: `The page cannot react to taps for ${time(tbt)} while it loads.`,
      detail: `It is busy running code, so taps and scrolling wait. The largest code files are ${names(scripts.map(src)) || 'inside the page'}; which of them did it is not recorded.`,
      why: 'People tap, nothing happens, and they tap again. It feels broken, most of all on cheaper phones.',
      requests: [main.id, ...scripts.map(({ id }) => id)],
      evidence: [
        [main, 'vitals.tbt', tbt],
        ...scripts.map((script): [Request, string, number] => [script, 'decodedBytes', script.decodedBytes]),
      ],
      fix: {
        summary: 'Load the code the first screen does not need later, and do long work in small steps.',
        exact:
          'Defer or lazily import scripts the first screen does not need, and split tasks longer than 50 ms.',
        target: scripts[0] ? `script[src*="${src(scripts[0])}"]` : 'script',
        code: 'for (const item of items) {\n  render(item);\n  await scheduler.yield();\n}',
      },
      verify: `Scan again. The page is held up for less than 300 ms. It was ${time(tbt)}.`,
    }),
  ];
};
