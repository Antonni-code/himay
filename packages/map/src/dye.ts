type Rgb = [number, number, number];

/** Colours that yarn is dyed in, as many as there are `--dye` tokens. */
export const DYES = 7;

/**
 * Which colour the yarn of every outside service has: they get theirs in the order in which the page first asked them for
 * something, so a page looks the same every time.
 */
export function dyes(files: { owner: string; self: boolean; start: number }[]): Map<string, number> {
  const first = new Map<string, number>();
  for (const { owner, self, start } of files)
    if (!self) first.set(owner, Math.min(start, first.get(owner) ?? start));
  const order = [...first].sort(([, a], [, b]) => a - b);
  return new Map(order.map(([owner], at) => [owner, at]));
}

/** All yarns there are: the raw wool of the site itself, then every dye, then every dye spun together with raw wool. */
export const yarns = (raw: Rgb, dyed: Rgb[]): Rgb[] => [
  raw,
  ...dyed,
  ...dyed.map((tone) => tone.map((part, i) => part * 0.5 + (raw[i] as number) * 0.5) as unknown as Rgb),
];
/** The yarn of a service among those. */
export const yarnOf = (dye: number): number => 1 + (dye % (DYES * 2));
