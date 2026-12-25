import { count, size } from '@himay/schema/words';
import { called, clamp, finding, group, names, type Rule, src, steady, sum } from './page.ts';

/** Pictures with far more pixels than they are shown with, or simply far too heavy. */
export const heavyPicture: Rule = ({ pictures, byId }) =>
  [...group(pictures, ({ request }) => request).values()].flatMap((uses) => {
    const request = byId.get(uses[0]?.request ?? '');
    const largest = uses.reduce((a, b) => (b.shown[0] * b.shown[1] > a.shown[0] * a.shown[1] ? b : a));
    const [wide, high] = largest.natural;
    const [w, h] = largest.shown;
    if (!request || !w || !h) return [];
    // Sharp screens want up to twice the pixels in each direction, so only more than that is waste.
    const tooLarge = wide * high > w * h * 4 && request.bytes > 50_000;
    if (!tooLarge && request.bytes < 400_000) return [];
    const name = src(request);
    return [
      finding({
        rule: 'heavy-picture',
        about: steady(request.url),
        certainty: 'confirmed',
        impact: 0.2 + 0.6 * clamp(request.bytes / 3e6) + (largest.first ? 0.05 : 0),
        lens: 'slow',
        title: `One picture weighs ${size(request.bytes)}.`,
        detail: `${called(request.url)} is ${wide} × ${high} pixels and shown at ${w} × ${h}.${request.type === 'Image' && /png|bmp/.test(request.headers['content-type'] ?? '') ? ' It is saved as PNG, which keeps every pixel exactly. Photos do not need that.' : ''}`,
        why: 'On a phone it holds up everything else, and visitors pay for the data.',
        requests: [request.id],
        evidence: [
          [request, 'bytes', request.bytes],
          [request, 'pictures.natural', `${wide}x${high}`],
          [request, 'pictures.shown', `${w}x${h}`],
        ],
        fix: {
          summary:
            'Save it in a lighter format, in the size it is shown. Many website builders and free tools do this for you.',
          exact: 'Serve AVIF or WebP, with one size per screen through srcset.',
          target: `img[src*="${name}"]`,
          code: `<img src="${name.replace(/\.\w+$/, '')}-${w}.avif"\n  srcset="${name.replace(/\.\w+$/, '')}-${w}.avif 1x, ${name.replace(/\.\w+$/, '')}-${w * 2}.avif 2x"\n  width="${w}" height="${h}" alt="…">`,
        },
        verify: 'Scan again. The picture is under 400 KB and at most twice as wide as it is shown.',
      }),
    ];
  });

const TEXT = /^(?:Document|Stylesheet|Script|Fetch|XHR)$/;

export const notCompressed: Rule = ({ own }) => {
  const plain = own.filter(
    ({ type, status, headers, decodedBytes, fromCache }) =>
      TEXT.test(type) &&
      status === 200 &&
      !fromCache &&
      !headers['content-encoding'] &&
      decodedBytes > 20_000,
  );
  const all = sum(plain);
  if (all < 50_000) return [];
  plain.sort((a, b) => b.bytes - a.bytes);
  return [
    finding({
      rule: 'not-compressed',
      about: '',
      certainty: 'confirmed',
      impact: 0.2 + 0.4 * clamp(all / 1e6),
      lens: 'slow',
      title: `${size(all)} of text is sent at full size.`,
      detail: `${names(plain.map(src))} ${plain.length === 1 ? 'travels' : 'travel'} as they are. Every browser can receive text packed small, like a zip file.`,
      why: 'Packed, text often shrinks to a third or less. Now everyone waits longer than they have to.',
      requests: plain.map(({ id }) => id),
      evidence: plain.map((request) => [request, 'headers.content-encoding', null]),
      fix: {
        summary: 'Switch on packing on your server. Most hosts have a setting for it.',
        exact: 'Turn on Brotli or gzip for text responses.',
        target: 'response header content-encoding',
        code: '# nginx\ngzip on;\ngzip_types text/css application/javascript application/json image/svg+xml;',
      },
      verify: 'Scan again. These files arrive much smaller.',
    }),
  ];
};

const STATIC = /^(?:Stylesheet|Script|Image|Font|Media)$/;

/** Files a returning visitor has to download again. */
export const notKept: Rule = ({ own }) => {
  const again = own.filter(({ type, status, headers }) => {
    if (!STATIC.test(type) || status !== 200) return false;
    const rule = headers['cache-control'] ?? '';
    const age = Number(/(?:^|[\s,])max-age=(\d+)/.exec(rule)?.[1] ?? (headers.expires ? 86_400 : 0));
    return /no-store|no-cache/.test(rule) || age < 86_400;
  });
  const all = sum(again);
  if (all < 100_000) return [];
  again.sort((a, b) => b.bytes - a.bytes);
  return [
    finding({
      rule: 'not-kept',
      about: '',
      certainty: 'confirmed',
      impact: 0.1 + 0.3 * clamp(all / 3e6),
      lens: 'slow',
      title: `Returning visitors download ${size(all)} again.`,
      detail: `Browsers may not keep ${count(again.length, 'file')} for even a day: ${names(again.map(src))}.`,
      why: 'People who come back wait as long as the first time, and pay for the same data again.',
      requests: again.map(({ id }) => id),
      evidence: again.map((request) => [
        request,
        'headers.cache-control',
        request.headers['cache-control'] ?? null,
      ]),
      fix: {
        summary: 'Let browsers keep these files for a year, and give a file a new name whenever it changes.',
        exact: 'Put a content hash in each file name and cache the file for a year, immutable.',
        target: 'response header cache-control',
        code: 'Cache-Control: public, max-age=31536000, immutable',
      },
      verify: 'Scan again. This finding is gone, because browsers may keep the files for a day or more.',
    }),
  ];
};
