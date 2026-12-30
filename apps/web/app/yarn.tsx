import { DYES } from '@himay/map/dye';
import type { Owner } from './choice.ts';

/** The colour that the yarn of an owner has on the table. */
export const toneOf = ({ dye }: Pick<Owner, 'dye'>): string =>
  dye === null ? 'var(--wool)' : `var(--tone${(dye % DYES) + 1})`;

/** A small ball of somebody's yarn, so that a name in a list and a ball on the table are seen to belong together. */
export const Yarn = ({ owner }: { owner: Owner }) => (
  <i
    className={owner.leak && owner.dye !== null ? 'yarn leaking' : 'yarn'}
    style={{ backgroundColor: toneOf(owner) }}
    aria-hidden="true"
  />
);
