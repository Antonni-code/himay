import { describe, expect, it } from 'vitest';
import { along, curled, emptyRoute, route, span } from '../src/curl.ts';
import type { Mark } from '../src/index.ts';
import { layout } from '../src/layout.ts';
import { askers } from '../src/links.ts';
import { createScene } from '../src/scene.ts';
import type { Point } from '../src/vector.ts';

const box = { w: 1200, h: 800, l: 372, r: 14, t: 22, b: 78 };
const FRAME = 1 / 60;

/** Twelve files of the site, then what every service is asked for, all mixed. */
const page = (services: number[], parent: (n: number) => string = () => 'r0'): Mark[] => {
  const owners = services.flatMap((count, n) => Array.from({ length: count }, () => `Service ${n}`));
  return [...Array.from({ length: 12 }, () => ''), ...owners].map((owner, n) => ({
    id: `r${n}`,
    owner: owner || 'This site',
    self: !owner,
    bytes: n % 9 ? (n % 7) * 9000 : 400000,
    start: n * 20,
    end: n * 20 + 90,
    leak: null,
    members: [`r${n}`],
    parent: n ? parent(n) : null,
  }));
};
function open(marks: Mark[]) {
  const scene = createScene();
  scene.reset();
  scene.set([], layout({ marks: [], box }));
  scene.aim(0, 'empty', null, null);
  scene.wind(0, FRAME, box);
  scene.set(marks, layout({ marks, box }));
  return scene;
}
const until = (
  scene: ReturnType<typeof open>,
  time: number,
  seconds: number,
  about: string | null = null,
  each = () => {},
) => {
  for (let n = 0; n < seconds * 60; n++) {
    scene.aim(time, 'done', about, FRAME);
    scene.wind(0, FRAME, box);
    each();
  }
};

describe('the end of a cord', () => {
  it('bends over when it is short, and curls up the longer it gets', () => {
    const turns = [0, 60, 200, 600, 1200].map((length) => curled({ length, pitch: 14 }, length)[1]);
    expect(turns[1]).toBeLessThan(Math.PI);
    for (let n = 1; n < turns.length; n++) expect(turns[n]).toBeGreaterThan(turns[n - 1] as number);
    // Ten times as many drops need nowhere near ten times the room.
    expect(span({ length: 1200, pitch: 14 }).reach).toBeLessThan(
      span({ length: 120, pitch: 14 }).reach * 2.5,
    );
  });

  it('runs from the yarn to its place without a kink', () => {
    for (const side of [1, -1] as const)
      for (const length of [64, 300, 1100]) {
        const curl = { length, pitch: 14 };
        const way = route(
          { from: [0, 0], heading: [1, 0], to: [180, 240], curl, side, shake: 0 },
          emptyRoute(),
        );
        const whole = way.length[way.count - 1] as number;
        let last: number | null = null;
        for (let s = 6; s < whole - 6; s += 3) {
          const [a, b] = [along(way, s - 3), along(way, s + 3)];
          const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
          if (last !== null) expect(Math.cos(angle - last)).toBeGreaterThan(0.82);
          last = angle;
        }
        expect(along(way, 0)).toEqual([0, 0]);
      }
  });
});

describe('cords', () => {
  it('come out from under the ball, one for each service, each in its own colour', () => {
    const marks = page([1, 4, 30, 88]);
    const scene = open(marks);
    until(scene, 9000, 8);
    const cords = [...scene.cords.all()];
    expect(cords.map(({ bundle }) => bundle.marks.length).sort((a, b) => a - b)).toEqual([1, 4, 30, 88]);
    for (const { line, total, used, front } of cords) {
      expect(used).toBeGreaterThan(0);
      expect(front).toBeLessThan(1);
      const [x, y] = line.at(total);
      const { x: cx, y: cy, r } = scene.core();
      expect(Math.hypot(x - cx, y - cy)).toBeLessThan(r);
      const [sx, sy] = line.at(line.source());
      expect(Math.hypot(sx - cx, sy - cy) / r).toBeCloseTo(1, 0);
    }
    expect(new Set(cords.map(({ bundle }) => bundle.dye)).size).toBe(4);
  });

  it('carry their files in the order they were asked for, apart, on the table and off the yarn', () => {
    const marks = page([1, 4, 30, 88, 12, 3]);
    const scene = open(marks);
    until(scene, 9000, 8);
    const { r, core } = scene.placed() as NonNullable<ReturnType<typeof scene.placed>>;
    const spots = marks.map((_, at) => scene.strands.end(scene.slotOf(at)));
    let overlaps = 0;
    marks.forEach((mark, a) => {
      if (mark.self) return;
      const [ax, ay] = spots[a] as [number, number, number];
      expect(ax).toBeGreaterThan(box.l);
      expect(ax).toBeLessThan(box.w - box.r);
      expect(ay).toBeGreaterThan(box.t);
      expect(ay).toBeLessThan(box.h - box.b);
      expect(Math.hypot((ax - core.x) / core.coil.x, (ay - core.y) / core.coil.y)).toBeGreaterThan(1);
      for (let b = a + 1; b < marks.length; b++) {
        const [bx, by] = spots[b] as [number, number, number];
        if (Math.hypot(ax - bx, ay - by) < (r[a] as number) + (r[b] as number) - 1) overlaps++;
      }
    });
    expect(overlaps).toBeLessThan(3);
    for (const { bundle } of scene.cords.all())
      bundle.places.forEach((place, i) => {
        if (i) expect(place).toBeGreaterThan(bundle.places[i - 1] as number);
      });
  });

  it('are drawn out by their first drop, and never jump', () => {
    const scene = open(page([6, 40]));
    const before = new Map<string, [number, number, number]>();
    until(scene, 9000, 4, null, () => {
      for (const { bundle, line, front, used } of scene.cords.all()) {
        if (!used) continue;
        const tip = line.at(front) as [number, number, number];
        const old = before.get(bundle.owner);
        if (old) expect(Math.hypot(tip[0] - old[0], tip[1] - old[1])).toBeLessThan(60);
        before.set(bundle.owner, tip);
      }
    });
    expect(before.size).toBe(2);
  });

  it('show who asked for a file, and what that asked for, only while somebody looks at it', () => {
    // Every file of a service was asked for by the third file of the site.
    const scene = open(page([5, 9], (n) => (n > 11 ? 'r3' : 'r0')));
    const ends = () => scene.links.slots().map((slot) => scene.strands.end(slot));
    const at = (n: number) => scene.strands.end(scene.slotOf(n));
    const near = ([x, y]: Point, [u, v]: Point) => Math.hypot(x - u, y - v) < 2;
    until(scene, 9000, 6);
    expect(ends()).toHaveLength(0);
    // What asked for it, and what asked for that.
    until(scene, 9000, 2, 'r13');
    expect(ends()).toHaveLength(2);
    expect(ends().some((end) => near(end, at(13)))).toBe(true);
    expect(ends().some((end) => near(end, at(3)))).toBe(true);
    // One thread to each service it asked, not one to each file.
    until(scene, 9000, 2, 'r3');
    expect(ends()).toHaveLength(3);
    until(scene, 9000, 2);
    expect(ends()).toHaveLength(0);
  });

  it('come to an end where files have asked for each other', () => {
    const marks = page([2], (n) => ['r13', 'r12'][n - 12] ?? 'r0');
    const index = new Map(marks.map(({ id }, at) => [id, at]));
    expect(askers(marks, 9000, index, () => [0, 0, 0], 'r12').size).toBe(2);
  });
});

describe('somebody who wants no motion', () => {
  it('sees the same as others do once it has come to rest', () => {
    const marks = page([5, 1]);
    const moved = open(marks);
    until(moved, 9999, 12);
    const jumped = open(marks);
    jumped.aim(9999, 'done', null, null);
    jumped.wind(0, 0, box);
    marks.forEach((_, at) => {
      const [a, b] = [moved, jumped].map((scene) => scene.strands.end(scene.slotOf(at)));
      const off = Math.hypot(
        (a?.[0] as number) - (b?.[0] as number),
        (a?.[1] as number) - (b?.[1] as number),
      );
      expect(off).toBeLessThan(3);
    });
  });
});
