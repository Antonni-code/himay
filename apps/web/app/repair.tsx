import { message, prompt } from '@himay/rules';
import type { Finding, Report } from '@himay/schema';
import { useEffect, useState } from 'react';

const WAYS = { ai: 'With AI', someone: 'My developer', self: 'Myself' } as const;
type Way = keyof typeof WAYS;
const KEY = 'himay-way';

/** Copies a text and says so where the button was pressed. */
export function Copy({ text, name, main }: { text: string; name: string; main?: boolean }) {
  const [said, setSaid] = useState(name);
  // Back to its name, so it can be pressed again.
  useEffect(() => {
    if (said === name) return;
    const wait = setTimeout(() => setSaid(name), 2500);
    return () => clearTimeout(wait);
  }, [said, name]);
  const copy = () =>
    navigator.clipboard.writeText(text).then(
      () => setSaid('Copied'),
      () => setSaid('Not allowed. Select the text instead'),
    );
  return (
    <button type="button" className={main ? 'main' : 'act'} onClick={copy}>
      <span aria-live="polite">{said}</span>
    </button>
  );
}

const read = (): Way => {
  try {
    const kept = localStorage.getItem(KEY);
    return kept && kept in WAYS ? (kept as Way) : 'ai';
  } catch {
    return 'ai';
  }
};

/** The same repair for three people: who builds with AI, who has somebody for it, and who writes the code. */
export function Repair({ finding, report }: { finding: Finding; report: Report }) {
  const [way, setWay] = useState<Way>(read);
  const { fix } = finding;
  const choose = (next: Way) => {
    setWay(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Then it is asked again next time.
    }
  };
  const text = way === 'ai' ? prompt([finding], report) : message(finding, report);
  return (
    <div className="repair">
      <fieldset className="shapes" aria-label="Who fixes it">
        {(Object.keys(WAYS) as Way[]).map((each) => (
          <button key={each} type="button" aria-pressed={way === each} onClick={() => choose(each)}>
            {WAYS[each]}
          </button>
        ))}
      </fieldset>
      {way === 'self' ? (
        <>
          <p>{fix.exact || fix.summary}</p>
          <p className="path">{fix.target}</p>
          {fix.code && (
            <>
              {/* biome-ignore lint/a11y/noNoninteractiveTabindex: long lines scroll, and the keyboard has to reach them */}
              <pre tabIndex={0}>{fix.code}</pre>
              <Copy key="code" text={fix.code} name="Copy the example" />
            </>
          )}
        </>
      ) : (
        <>
          <p>
            {way === 'ai'
              ? 'Copy this, then paste it into the AI you build with.'
              : 'A message you can send as it is.'}
          </p>
          <Copy key={way} main text={text} name={way === 'ai' ? 'Copy for my AI' : 'Copy the message'} />
          {/* biome-ignore lint/a11y/noNoninteractiveTabindex: it scrolls, and the keyboard has to reach it */}
          <pre className="letter" tabIndex={0}>
            {text}
          </pre>
          {way === 'ai' && (
            <a className="act" href="/connect">
              Let your AI check by itself
            </a>
          )}
        </>
      )}
    </div>
  );
}
