import { count, kind, size, time } from '@himay/map';
import { memo } from 'react';
import type { Owner } from './choice.ts';
import { Yarn } from './yarn.tsx';

/** Everything the map can do, as plain tables. */
export const List = memo(function List({
  owners,
  selected,
  onPick,
}: {
  owners: Owner[];
  selected: string | null;
  onPick: (id: string) => void;
}) {
  return (
    <section className="list glass" data-glass="list" aria-label="Everything the page loaded, as a list">
      <div className="roll">
        {owners.map((owner) => (
          <table key={owner.name}>
            <caption>
              <Yarn owner={owner} />
              <span>{owner.name}</span>
              <span className="n">
                {count(owner.items.length, 'thing')} · {size(owner.bytes)}
              </span>
            </caption>
            <thead>
              <tr>
                <th scope="col">What</th>
                <th scope="col">Kind</th>
                <th scope="col">Size</th>
                <th scope="col">Started</th>
                <th scope="col">Took</th>
              </tr>
            </thead>
            <tbody>
              {owner.items.map((item) => (
                <tr key={item.id} className={item.leak === 'confirmed' ? 'bad' : undefined}>
                  <td>
                    <button type="button" aria-pressed={item.id === selected} onClick={() => onPick(item.id)}>
                      {item.name}
                      {item.leak && ` (${item.leak === 'possible' ? 'possible leak' : 'leak'})`}
                    </button>
                  </td>
                  <td>{kind(item.type)}</td>
                  <td>{item.failed ? 'failed' : size(item.bytes)}</td>
                  <td>{time(item.start)}</td>
                  <td>{item.end === null ? 'still open' : time(item.end - item.start)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>
    </section>
  );
});
