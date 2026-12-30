import { describe, expect, it } from 'vitest';
import { REST } from '../src/ball.ts';
import { createTurns, left, stand } from '../src/roll.ts';
import { dot, size } from '../src/vector.ts';

describe('a ball that rolls', () => {
  const [core, full] = [70, 300];

  it('never gets larger as its yarn runs off, and turns faster the smaller it is', () => {
    const turned = createTurns(core, full);
    expect(turned(0)).toBe(0);
    expect(turned(1)).toBeCloseTo(1, 6);
    let last = 0;
    for (let out = 0.05; out < 1.001; out += 0.05) {
      expect(left(core, full, out)).toBeLessThan(left(core, full, out - 0.05));
      const step = turned(out) - turned(out - 0.05);
      expect(step).toBeGreaterThan(last);
      last = step;
    }
  });

  it('stays in the room there is, however large it still is', () => {
    for (const ball of [full, 200, core])
      for (let angle = 0; angle < 6.3; angle += 0.3) {
        const road = {
          x: Math.cos(angle) * 320,
          y: Math.sin(angle) * 230,
          heading: [-Math.sin(angle), Math.cos(angle)] as const,
          left: 9,
        };
        const { x, y, leaves } = stand(road, ball, full, REST, 0);
        expect(Math.hypot(x, y) + ball).toBeLessThan(full * 1.31);
        // Its yarn comes off on the outside and runs back along the way it came.
        expect(size(leaves.foot)).toBeCloseTo(1, 6);
        expect(dot(leaves.foot, leaves.on)).toBeCloseTo(0, 6);
        expect(leaves.foot[0] * road.x + leaves.foot[1] * road.y).toBeGreaterThan(0);
      }
  });

  it('stands in the middle before anybody pushes it, and once all of its yarn lies there', () => {
    const road = { x: 60, y: 90, heading: [1, 0] as const, left: 0 };
    expect(stand(road, core, full, REST, 0)).toMatchObject({ x: 0, y: 0 });
    expect(stand({ ...road, left: 9 }, full, full, REST, 1)).toMatchObject({ x: 0, y: 0 });
  });
});
