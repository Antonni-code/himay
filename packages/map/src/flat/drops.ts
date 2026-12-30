import type { Tones } from '../dress.ts';
import type { Rgb } from '../gl/painter.ts';
import { paper } from './paper.ts';
import { over, ROOM, type Shine, under } from './shine.ts';
import { lit, numberOf } from './tone.ts';
import { piece } from './yarn.ts';

type Canvas = CanvasRenderingContext2D;
/** Loading is an empty skin, `group` stands for several small ones together. */
export type Drop = {
  x: number;
  y: number;
  r: number;
  /** Its radius once it is a whole drop. Pictures are made for that and shown smaller while it swells. */
  full: number;
  /** Null for clear water. */
  tone: Rgb | null;
  kind: Shine['kind'];
  /** The yarn it hangs on: its colour, how thick it is, which way it runs there, and whether it ends there. */
  yarn: { tone: Rgb; width: number; way: [number, number]; ends: boolean };
};

/** How much larger yarn looks in the middle of a drop. */
const LARGER = 1.7;
/** A drop smaller than this, in pixels, is kept as a whole picture for each of a few directions. */
const SMALL = 15;
const TURNS = 16;
/** The largest radius that shade is worked out for. */
const SOFT = 12;
const STEP = 1.22;
/** Yarn in them comes in steps of so many pixels. */
const THIN = 2;
/** New pictures of whole drops that may still be made for this picture of the page. */
let left = Number.POSITIVE_INFINITY;
/** Many drops that fill up at once would hold up the page. Those that have to wait look like another one of their size. */
export function ration(many: number): void {
  left = many;
}
const KINDS = ['full', 'loading', 'group'] as const;
/** The last one that was made for each size, colour and yarn, whichever way that runs. */
const alike = new Map<number, HTMLCanvasElement>();
const kept = new Map<string | number, HTMLCanvasElement>();
function keep(key: string | number, make: () => HTMLCanvasElement): HTMLCanvasElement {
  let picture = kept.get(key);
  if (!picture) {
    picture = make();
    // Another look brings other colours. The old ones are not needed again soon.
    if (kept.size > 900) {
      kept.clear();
      alike.clear();
    }
    kept.set(key, picture);
  }
  return picture;
}

/** Water on yarn. `scale` is how many pixels the canvas has for one of the page. */
export function drawDrop(g: Canvas, drop: Drop, tones: Tones, scale: number): void {
  const { x, y, r, full, kind, tone, yarn } = drop;
  if (r < 0.5) return;
  // In steps, so that drops of about the same size share their pictures.
  const size = Math.max(3, Math.round(STEP ** Math.round(Math.log(full * scale) / Math.log(STEP))));
  if (size >= SMALL) {
    paint(g, drop, tones, size);
    return;
  }
  const [cos, sin] = yarn.way;
  // Yarn that goes right through looks the same from both its ends.
  const round = yarn.ends ? TURNS : TURNS / 2;
  const turn = Math.round((Math.atan2(sin, cos) / (Math.PI * 2)) * TURNS + TURNS) % round;
  const thin = Math.min(63, Math.round(((yarn.width / full) * size) / THIN));
  // One number for all that makes a difference. An empty skin shows nothing of the yarn, so all of its size share one.
  const empty = kind === 'loading';
  const water =
    (((tone ? numberOf(tone) + 1 : 0) * 3 + KINDS.indexOf(kind)) * 2 + +tones.dark) * SMALL + size;
  const inner = empty ? 0 : ((numberOf(yarn.tone) * 64 + thin) * TURNS + turn) * 2 + +yarn.ends + 1;
  const key = inner * 2 ** 16 + water;
  const same = numberOf(yarn.tone) * 2 ** 16 + water;
  let picture = kept.get(key);
  if (!picture && !empty && left-- <= 0) {
    picture = alike.get(same);
    if (!picture) {
      drawDrop(g, { ...drop, kind: 'loading' }, tones, scale);
      return;
    }
  }
  picture ??= keep(key, () => {
    const side = Math.ceil(size * ROOM * 2) + 2;
    const [canvas, own] = paper(side, side);
    const middle = side / 2;
    const angle = (turn / TURNS) * Math.PI * 2;
    const way: [number, number] = [Math.cos(angle), Math.sin(angle)];
    const one = { ...drop, x: middle, y: middle, r: size, yarn: { ...yarn, width: thin * THIN, way } };
    paint(own, one, tones, size);
    alike.set(same, canvas);
    return canvas;
  });
  const half = (picture.width / 2 / size) * r;
  g.drawImage(picture, x - half, y - half, half * 2, half * 2);
}

/** Its shade, the table seen through it, the yarn in it, which it enlarges, and the light on it. */
function paint(g: Canvas, drop: Drop, tones: Tones, size: number): void {
  const { x, y, r, tone, kind } = drop;
  const name = `${kind} ${tone && numberOf(tone)} ${tones.dark}`;
  const shine: Shine = { r: size, dark: tones.dark, tint: tone, kind };
  const put = (picture: HTMLCanvasElement, of: number) => {
    const half = (picture.width / 2 / of) * r;
    g.drawImage(picture, x - half, y - half, half * 2, half * 2);
  };
  // The shade is soft, so a small picture of it does for every size.
  const soft = Math.min(size, SOFT);
  put(
    keep(`under ${name} ${soft}`, () => under({ ...shine, r: soft })),
    soft,
  );
  if (kind !== 'loading') {
    g.beginPath();
    g.arc(x, y, r * 0.985, 0, Math.PI * 2);
    g.fillStyle = tone ? lit(tone, 0.5) : lit(tones.paper, tones.dark ? 1.25 : 0.97);
    g.fill();
    inside(g, drop, tones.dark);
  }
  put(
    keep(`over ${name} ${size}`, () => over(shine)),
    size,
  );
}

/** Yarn as a drop shows it: thick in the middle, and as thin as it is where it goes in and comes out. */
function inside(g: Canvas, { x, y, r, tone, yarn }: Drop, dark: boolean): void {
  const { width, ends } = yarn;
  const [cos, sin] = yarn.way;
  const half = Math.min(r * 0.86, (width / 2) * LARGER);
  const thin = Math.min(half * 0.8, width * 0.4);
  const edge = Math.sqrt(Math.max(0, 0.95 - (thin / r) ** 2)) * r;
  // Where the yarn ends it does so in the middle of its last drop, and is round there.
  const last = ends ? half * 0.9 : edge;
  g.save();
  g.transform(cos, sin, -sin, cos, x, y);
  g.beginPath();
  g.moveTo(-edge, -thin);
  g.quadraticCurveTo(-edge * 0.55, -half, 0, -half);
  if (ends) g.bezierCurveTo(last, -half, last, half, 0, half);
  else {
    g.quadraticCurveTo(edge * 0.55, -half, edge, -thin);
    g.lineTo(edge, thin);
    g.quadraticCurveTo(edge * 0.55, half, 0, half);
  }
  g.quadraticCurveTo(-edge * 0.55, half, -edge, thin);
  g.closePath();
  g.clip();
  const scale = g.getTransform();
  const pixels = Math.hypot(scale.a, scale.b);
  const thick = Math.max(4, Math.round((half * 2 * pixels) / 6) * 6);
  const picture = piece(thick, Math.atan2(sin, cos), tone ?? yarn.tone, dark);
  const fits = (half * 2) / thick;
  const long = Math.min(picture.width, (edge * 2) / fits);
  g.drawImage(
    picture,
    0,
    0,
    long,
    picture.height,
    -edge,
    (-picture.height / 2) * fits,
    edge * 2,
    picture.height * fits,
  );
  g.restore();
}
