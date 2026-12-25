import { app, tag } from './pages.ts';

/** The shop behind "See an example". Its names end in .example, which belongs to nobody. */
const NAMES = {
  'tag.metrics.test': 'tag.metrics.example',
  'metrics.shop.himay.test': 'stats.shop.example',
  'shop.himay.test': 'shop.example',
};
const renamed = (text: string) =>
  Object.entries(NAMES).reduce((now, [from, to]) => now.replaceAll(from, to), text);

const products = Array.from(
  { length: 16 },
  (_, n) =>
    `<img src="http://pictures.shop.example/logo.png?item=${n + 1}" width="80" height="40" alt="Item ${n + 1}" loading="eager">`,
).join('\n');

export const market = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Corner shop</title>
<meta name="viewport" content="width=device-width">
<link rel="stylesheet" href="http://letters.example/colours.css">
<link rel="stylesheet" href="/base.css"><script src="/market/checkout.js"></script>
<script async src="http://tag.metrics.example/market/tag.js"></script>
<script async src="http://pay.example/late.js"></script>
<body><h1>Corner shop</h1><p>A page with problems planted on purpose.</p>
<img src="/hero.png" width="1200" height="600" alt="Two colours">
${products}
<iframe src="http://chat.helper.example/frame" title="Chat" width="300" height="80"></iframe>
<iframe src="http://maps.example/frame" title="Map" width="300" height="80"></iframe>
<script src="http://reviews.example/market/reviews.js"></script>
<script src="/late.js"></script></body></html>`;

/** The same shop after its owner followed the first three findings. */
export const marketMended = market
  .replace('<script src="/market/checkout.js"></script>', '')
  .replace('<script async src="http://tag.metrics.example/market/tag.js"></script>\n', '')
  .replace('<img src="/hero.png" width="1200" height="600" alt="Two colours">\n', '');

export const marketFiles = {
  '/market': market,
  '/market/checkout.js': app.replace('//# sourceMappingURL=app.js.map\n', ''),
  '/market/tag.js': renamed(tag),
  '/market/reviews.js': `for (let page = 1; page < 5; page++) fetch('http://reviews.example/logo.png?review=' + page, { mode: 'no-cors' });`,
};
