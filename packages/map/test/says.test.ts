import { describe, expect, it } from 'vitest';
import type { Ball } from '../src/ball.ts';
import { toMarks } from '../src/index.ts';
import { linesOf, type Saying, saying } from '../src/says.ts';
import { createTable, type Sight } from '../src/table.ts';
import { item, items } from './given.ts';

it('knows what people call a company or a site', () => {
  expect(linesOf('reviews.example')).toEqual(['REVIEWS']);
  expect(linesOf('www.shop.co.uk')).toEqual(['SHOP']);
  expect(linesOf('cdn.images.example')).toEqual(['CDN', 'IMAGES']);
  expect(linesOf('Service 4')).toEqual(['SERVICE 4']);
  expect(linesOf('Tag Manager')).toEqual(['TAG', 'MANAGER']);
  expect(linesOf('localhost')).toEqual(['LOCALHOST']);
  for (const line of linesOf('a-very-long-name-that-goes-on-and-on.example'))
    expect(line.length).toBeLessThan(19);
});

describe('the words on the table', () => {
  const sight: Sight = {
    phase: 'done',
    time: 1e6,
    lens: null,
    hot: null,
    open: null,
    faced: null,
    over: null,
    pressed: false,
  };
  const say = (list = items(30), look: Partial<Sight> = {}, more: Partial<Saying> = {}) => {
    const table = createTable();
    table.set(toMarks(list));
    const now = { ...sight, ...look };
    table.step(null, now, { w: 1200, h: 800, l: 0, r: 0, t: 0, b: 0 }, null, null);
    return saying({
      sight: now,
      balls: table.balls(),
      host: 'shop.example',
      latest: null,
      tall: false,
      ...more,
    });
  };

  it('count the companies, and only those', () => {
    expect(say().lines).toEqual(['7 OTHER', 'COMPANIES']);
    expect(say([item(0), item(1)]).lines).toEqual(['1 OTHER', 'COMPANY']);
    expect(say([item(0), item(3)]).lines).toEqual(['NOBODY', 'ELSE']);
  });

  it('name the ball under the pointer, and the one that is open', () => {
    expect(say(items(30), { over: 'Service 2' })).toMatchObject({
      lines: ['SERVICE 2'],
      small: expect.stringMatching(/^\d+ files, \d+ (B|KB)$/),
    });
    expect(say(items(30), { over: 'This site' }).lines).toEqual(['SHOP']);
    expect(say(items(30), { open: 'Service 2' }).lines).toEqual(['SERVICE 2']);
  });

  it('name the company that comes in while a page loads', () => {
    const latest = { owner: 'maps.example', self: false } as Ball;
    expect(say(items(30), { phase: 'scanning' }, { latest }).lines).toEqual(['MAPS']);
    expect(say(items(30), { phase: 'scanning' }).lines).toEqual(['SHOP']);
  });

  it('never call something a leak that is only possible', () => {
    const with_ = (leak: 'confirmed' | 'possible') => [item(0), item(1, { leak }), item(2)];
    const hot = new Set(['r1']);
    expect(say(with_('confirmed'), { lens: 'leaks', hot }).lines).toEqual(['1 FILE', 'LEAKS']);
    expect(say(with_('possible'), { lens: 'leaks', hot }).lines).toEqual(['MAYBE', 'A LEAK']);
    expect(say(items(3), { lens: 'leaks', hot: new Set() }).lines).toEqual(['NO LEAK', 'FOUND']);
    expect(say(items(3), { lens: 'slow', hot: new Set() }).lines).toEqual(['NOTHING', 'SLOW']);
  });
});
