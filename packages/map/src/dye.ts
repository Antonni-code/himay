/** Colours that yarn is dyed in, as many as there are `--dye` tokens. After the last one they start again. */
export const DYES = 12;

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
