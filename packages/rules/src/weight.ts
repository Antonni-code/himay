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
        detail: `${called(request.url)} is ${wide} × ${high} pixels and shown at ${w} × ${h}.${request.type === 'Image' && /png|bmp/.test(request.headers['content-type'] ?? '') ? ' PNG keeps every pixel exactly, which photos do not need.' : ''}`,
        requests: [request.id],
        evidence: [
          [request, 'bytes', request.bytes],
          [request, 'pictures.natural', `${wide}x${high}`],
          [request, 'pictures.shown', `${w}x${h}`],
        ],
        fix: {
          summary: 'Save it as AVIF or WebP, and offer one size for each screen.',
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
      title: `${size(all)} of text is sent without compression.`,
      detail: `${names(plain.map(src))} ${plain.length === 1 ? 'travels' : 'travel'} at full size.`,
      requests: plain.map(({ id }) => id),
      evidence: plain.map((request) => [request, 'headers.content-encoding', null]),
      fix: {
        summary: 'Turn on Brotli or gzip for text on your server.',
        target: 'response header content-encoding',
        code: '# nginx\ngzip on;\ngzip_types text/css application/javascript application/json image/svg+xml;',
      },
      verify: 'Scan again. These files name a content-encoding.',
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
      detail: `${count(again.length, 'file')}, ${names(again.map(src))} among them, may not be kept for even a day.`,
      requests: again.map(({ id }) => id),
      evidence: again.map((request) => [
        request,
        'headers.cache-control',
        request.headers['cache-control'] ?? null,
      ]),
      fix: {
        summary: 'Put a version in each file name, and let browsers keep the file for a year.',
        target: 'response header cache-control',
        code: 'Cache-Control: public, max-age=31536000, immutable',
      },
      verify: 'Scan again. Pictures, styles, scripts and fonts name a max-age of a day or more.',
    }),
  ];
};
