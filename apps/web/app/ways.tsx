import { ago, EXAMPLE, forget, useEarlier } from './shelf.ts';

/** Ways in for whoever has no address at hand: the example, earlier scans, and the AI they build with. */
export function Ways({ onOpen }: { onOpen: (id: string) => void }) {
  const earlier = useEarlier().slice(0, 2);
  return (
    <>
      <a className="for-ai" data-glass="for-ai" href="/connect">
        Connect your AI
      </a>
      <nav className="ways" data-glass="ways" aria-label="Other ways in">
        <button type="button" onClick={() => onOpen(EXAMPLE)}>
          <b>See an example</b>
        </button>
        {earlier.map(({ id, host, at }) => (
          <button key={id} type="button" className="earlier" onClick={() => onOpen(id)}>
            <b>{host}</b> <span>{ago(at)}</span>
          </button>
        ))}
        {earlier.length > 0 && (
          <button type="button" className="forget" onClick={() => forget()}>
            Forget
            <span className="hidden"> earlier scans</span>
          </button>
        )}
      </nav>
    </>
  );
}
