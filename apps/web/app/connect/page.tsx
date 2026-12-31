import type { Metadata } from 'next';
import { Mark } from '../mark.tsx';
import { Mode } from '../mode.tsx';
import { Connect } from './connect.tsx';
import { ANSWERS } from './tools.ts';
import './connect.css';

export const metadata: Metadata = {
  title: 'Connect your AI · Himay',
  description: 'Let the AI you build with check your site before anyone visits.',
};

export default function Page() {
  return (
    <div className="connect" data-soft="true" data-pale="false">
      <header>
        <a className="logo" href="/" aria-label="Himay, to the start">
          <Mark />
          <span translate="no">himay</span>
        </a>
      </header>
      <Mode />
      <main>
        <section className="lead">
          <h1>Your AI checks it before anyone visits</h1>
          <p className="sub">
            Connect Himay to the tool you build with. Then ask “Is my site ready?” and get one of three
            answers, with what to fix first and how.
          </p>
          <dl>
            {ANSWERS.map(([answer, meaning]) => (
              <div key={answer}>
                <dt>{answer}</dt>
                <dd>{meaning}</dd>
              </div>
            ))}
          </dl>
        </section>
        <Connect />
      </main>
    </div>
  );
}
