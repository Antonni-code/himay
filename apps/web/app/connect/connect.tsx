'use client';
import { useState, useSyncExternalStore } from 'react';
import { Copy } from '../repair.tsx';
import { RULES } from '../words.ts';
import { HABIT, TOOLS } from './tools.ts';

const never = () => () => {};
/** The address of the Himay that shows this page, so it is also right on your own computer. */
const useAddress = () =>
  `${useSyncExternalStore(
    never,
    () => location.origin,
    () => 'https://himay.wbgkf9bxkm.workers.dev',
  )}/mcp`;

/** Yarn that lies under the three cards, so there is something to see through their glass. */
const LOOSE =
  'M760 -70C600 -30 470 60 520 190S330 330 170 300S-60 440 40 560S420 590 540 700S470 890 250 880S30 1010 150 1110S250 1230 230 1330';

export function Connect() {
  const address = useAddress();
  const [chosen, setChosen] = useState(0);
  const tool = TOOLS[chosen];
  if (!tool) return null;
  const text = tool.line(address);
  return (
    <div className="under">
      <svg className="loose" viewBox="0 0 600 1200" preserveAspectRatio="none" aria-hidden="true">
        <path d={LOOSE} />
        <path className="twist" d={LOOSE} />
      </svg>
      <ol className="steps">
        <li className="glass">
          <h2>Connect it once</h2>
          <fieldset className="tools" aria-label="The tool you build with">
            {TOOLS.map(({ name }, index) => (
              <button
                key={name}
                type="button"
                aria-pressed={chosen === index}
                onClick={() => setChosen(index)}
              >
                {name}
              </button>
            ))}
          </fieldset>
          <p>{tool.how}</p>
          <Text text={text} />
          <Copy key={tool.name} main text={text} name={tool.act} />
        </li>
        <li className="glass">
          <h2>Make it a habit</h2>
          <p>
            Give your AI this rule. In a project it belongs in the file AGENTS.md or CLAUDE.md, which your AI
            reads first.
          </p>
          <Text text={HABIT} />
          <Copy main text={HABIT} name="Copy the rule" />
        </li>
        <li className="glass">
          <h2>Ask before you share the link</h2>
          <p>
            The site has to be online, because Himay opens it like any visitor would. A preview address from
            your host works too. An address that starts with localhost exists only on your own computer.
          </p>
          <p>Himay only looks. It never signs in, clicks or sends a form, and it changes nothing.</p>
          <p className="fair">
            Scan only sites you may scan. <a href={RULES}>Terms</a>
          </p>
        </li>
      </ol>
    </div>
  );
}

function Text({ text }: { text: string }) {
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: it can scroll, and the keyboard has to reach it
    <pre tabIndex={0} translate="no">
      {text}
    </pre>
  );
}
