import { useEffect, useState } from 'react';

type Total = { since: string; people: number; scans: number };

const day = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
const many = (n: number, one: string, more: string) => `${n.toLocaleString('en')} ${n === 1 ? one : more}`;

/** How much the online Himay is used. Your own Himay counts nobody, so there it says nothing. */
export function Used() {
  const [total, setTotal] = useState<Total | null>(null);
  useEffect(() => {
    const left = new AbortController();
    fetch('/api/count', { signal: left.signal })
      .then(async (answer) => answer.status === 200 && setTotal(await answer.json()))
      .catch(() => {});
    return () => left.abort();
  }, []);
  if (!total?.scans) return null;
  const { people, scans, since } = total;
  return (
    <p className="used">
      {people > 0 && `${many(people, 'person', 'people')}, `}
      {many(scans, 'scan', 'scans')} since {day.format(new Date(since))}
    </p>
  );
}
