import { DYES } from '@himay/map/dye';
import type { Owner } from './choice.ts';

/** The colour that the yarn of an owner has on the map. Whoever gets a leak has red yarn there, the site itself never. */
function toneOf({ dye, leak }: Owner): string {
  if (dye === null) return 'var(--yarn)';
  if (leak) return 'var(--leak)';
  const dyed = `var(--dye${(dye % DYES) + 1})`;
  return dye % (DYES * 2) < DYES ? dyed : `color-mix(in srgb, ${dyed}, var(--yarn))`;
}

/** A short piece of somebody's yarn, so that a name in a list and a thread on the map are seen to belong together. */
export const Yarn = ({ owner }: { owner: Owner }) => (
  <i className="yarn" style={{ backgroundColor: toneOf(owner) }} aria-hidden="true" />
);
