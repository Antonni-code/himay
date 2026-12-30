import type { Ball } from './ball.ts';
import type { Words } from './ink.ts';
import type { Sight } from './table.ts';
import { count, size } from './words.ts';

/** Ends of names that say nothing about whose they are. */
const COMMON = /^(www|com|co|org|net|gov|edu|ac)$/;

/** Breaks a name into short lines, so that it can be set as large as possible. */
export function linesOf(name: string): string[] {
  const host = /^[^\s/]+\.[^\s/]+$/.test(name);
  const parts = host ? name.replace(/^www\./, '').split('.') : name.split(/[\s/]+/);
  if (host) {
    // reviews.example is known as "reviews". What comes before the last dot is the name.
    while (parts.length > 1 && (parts.length > 2 ? COMMON.test(parts.at(-2) ?? '') : false)) parts.pop();
    if (parts.length > 1) parts.pop();
  }
  const lines: string[] = [];
  for (const part of parts.filter(Boolean)) {
    const last = lines.at(-1);
    if (last !== undefined && (last.length + part.length < 7 || part.length < 3))
      lines[lines.length - 1] = `${last} ${part}`;
    else lines.push(part);
  }
  const cut = lines.slice(0, 3).map((line) => (line.length > 18 ? `${line.slice(0, 17)}…` : line));
  return cut.map((line) => line.toUpperCase());
}

const named = (ball: Ball, site: string) => linesOf(ball.self ? site || ball.owner : ball.owner);
const about = ({ files, bytes }: Ball) => `${count(files, 'file')}, ${size(bytes)}`;

export type Saying = {
  sight: Sight;
  balls: Ball[];
  /** The name of the site. */
  host: string;
  /** The company that came in last, while a page is still loading. */
  latest: Ball | null;
  tall: boolean;
};

/** What the lens says in two words. Only what our checks found is counted. */
function found({ lens, hot }: Sight, balls: Ball[]): string[] {
  if (lens === 'calls' && !hot) return ['WHO ASKED', 'FOR WHOM'];
  const marks = balls.flatMap((ball) => ball.marks).filter(({ id }) => hot?.has(id));
  const files = marks.reduce((sum, { members }) => sum + members.length, 0);
  const word = files === 1 ? 'FILE' : 'FILES';
  if (lens === 'slow') return files ? [`${files} SLOW`, word] : ['NOTHING', 'SLOW'];
  if (lens === 'calls') return [`${files} ${word}`];
  if (!files) return ['NO LEAK', 'FOUND'];
  const sure = marks.some(({ leak }) => leak === 'confirmed');
  if (!sure) return ['MAYBE', files === 1 ? 'A LEAK' : `${files} LEAKS`];
  return [`${files} ${word}`, files === 1 ? 'LEAKS' : 'LEAK'];
}

/** The words that stand on the table, in letters as large as the table. */
export function saying({ sight, balls, host, latest, tall }: Saying): Words {
  // On a wide table the site lies between two lines, or above the only one.
  const table = tall ? { at: 0.93, room: 0.44 } : { at: 0.9, room: 0.68, apart: true };
  const { phase, open, over, lens, hot } = sight;
  if (phase === 'empty')
    return { lines: tall ? ['WHO ELSE', 'IS IN HERE?'] : ['WHO', 'ELSE IS', 'IN HERE?'], at: 0, room: 0.98 };
  if (phase === 'failed' || phase === 'refused') return { lines: ['NOT', 'OPENED'], at: 0, room: 0.98 };
  const front = open === null ? undefined : balls.find(({ owner }) => owner === open);
  if (front) return { lines: named(front, host), at: 0.4, room: 0.98 };
  const touched = over === null ? undefined : balls.find(({ owner }) => owner === over);
  if (touched) return { lines: named(touched, host), small: about(touched), ...table };
  if (phase === 'scanning')
    return latest ? { lines: named(latest, host), ...table } : { lines: linesOf(host), ...table };
  if (lens || hot) return { lines: found(sight, balls), ...table };
  const others = balls.filter(({ self, files }) => !self && files).length;
  if (!others) return { lines: ['NOBODY', 'ELSE'], ...table };
  const word = others === 1 ? 'COMPANY' : 'COMPANIES';
  return { lines: [`${others} OTHER`, word], ...table };
}
