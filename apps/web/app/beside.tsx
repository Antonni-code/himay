import type { Item, Mark } from '@himay/map';
import type { Finding, Report } from '@himay/schema';
import type { Choice, Owner } from './choice.ts';
import { Company } from './company.tsx';
import { Details } from './details.tsx';
import { Problem } from './problem.tsx';
import { Share } from './share.tsx';
import { Sheet } from './sheet.tsx';

type Props = {
  choice: Choice;
  finding: Finding | undefined;
  owner: Owner | undefined;
  host: string;
  report: Report | undefined;
  items: Map<string, Item>;
  marks: Mark[];
  onPick: (id: string) => void;
  onFind: (fingerprint: string) => void;
  onBack: () => void;
  onRepeat: (() => void) | undefined;
};

/** What is open beside the table: a file, a finding, a company, or sharing. */
export function Beside(props: Props) {
  const { choice, finding, owner, host, report, items, marks, onPick, onFind, onBack, onRepeat } = props;
  const { selected } = choice;
  const [label, inside] = selected
    ? ['Selected file', <Details key="file" id={selected} {...{ report, items, marks, onPick, onFind }} />]
    : finding && report
      ? ['Finding', <Problem key="finding" {...{ finding, report, items, onPick, onRepeat }} />]
      : owner
        ? ['Company', <Company key="company" {...{ owner, host, report, onPick, onFind }} />]
        : ['Share', report && <Share key="share" {...{ report, items }} />];
  const from = finding ? 'the finding' : owner && (owner.self ? host : owner.name);
  return (
    <Sheet
      key={selected ?? choice.finding ?? choice.owner ?? 'share'}
      label={label}
      back={selected && from ? `Back to ${from}` : null}
      onBack={onBack}
    >
      {inside}
    </Sheet>
  );
}
