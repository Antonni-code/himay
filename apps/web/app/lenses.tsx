import type { Lens } from '@himay/map';

const LENSES: [Exclude<Lens, null>, string][] = [
  ['slow', 'Slow'],
  ['calls', 'Contacts'],
  ['leaks', 'Leaks'],
];

type Props = { active: Lens; onLens: (lens: Exclude<Lens, null>) => void };

/** Three ways to look at the same map. */
export function Lenses({ active, onLens }: Props) {
  return (
    <fieldset className="lens glass" data-glass="lens" aria-label="What to look at">
      <span className="drop" aria-hidden="true" />
      {LENSES.map(([id, name]) => (
        <button key={id} type="button" data-lens={id} aria-pressed={active === id} onClick={() => onLens(id)}>
          {name}
        </button>
      ))}
    </fieldset>
  );
}
