import type { Item, Mark } from '@himay/map';
import type { Finding, Report } from '@himay/schema';
import type { Choice } from './choice.ts';
import { Details } from './details.tsx';
import { Problem } from './problem.tsx';
import { Share } from './share.tsx';
import { Sheet } from './sheet.tsx';

type Props = {
  choice: Choice;
  finding: Finding | undefined;
  report: Report | undefined;
  items: Map<string, Item>;
  marks: Mark[];
  onPick: (id: string) => void;
  onFind: (fingerprint: string) => void;
  onBack: () => void;
  onRepeat: (() => void) | undefined;
};

/** What is open beside the map: a file, a finding, or sharing. */
export function Beside({ choice, finding, report, items, marks, onPick, onFind, onBack, onRepeat }: Props) {
  const { selected } = choice;
  return (
    <Sheet
      key={selected ?? choice.finding ?? 'share'}
      label={selected ? 'Selected file' : finding ? 'Finding' : 'Share'}
      nested={selected !== null && finding !== undefined}
      onBack={onBack}
    >
      {selected ? (
        <Details id={selected} {...{ report, items, marks, onPick, onFind }} />
      ) : finding && report ? (
        <Problem {...{ finding, report, items, onPick, onRepeat }} />
      ) : (
        report && <Share {...{ report, items }} />
      )}
    </Sheet>
  );
}
