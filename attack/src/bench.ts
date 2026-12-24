import { scan } from './stack.ts';

/**
 * pnpm bench        Ten runs of the demo page, one after another, timed from the moment a person presses the button.
 * pnpm bench busy   Twenty visitors, two at a time, to see that used browsers come back fast enough.
 */
const busy = process.argv[2] === 'busy';
const total = busy ? 20 : 10;
type Run = { 'first request (s)': number; 'report (s)': number; status: string; requests: number };
const runs: Run[] = [];
let turn = 0;

const lane = async (number: number) => {
  while (turn++ < total) {
    const { report, seconds, firstEvent } = await scan(
      `http://${busy ? `trap${number}.test` : 'shop.himay.test'}/`,
    );
    runs.push({
      'first request (s)': Number(firstEvent.toFixed(2)),
      'report (s)': Number(seconds.toFixed(2)),
      status: report.status,
      requests: report.requests.length,
    });
  }
};
await Promise.all(busy ? [lane(1), lane(2)] : [lane(1)]);
console.table(runs);
const good = runs.every(
  (run) => run['first request (s)'] <= 5 && run['report (s)'] <= 30 && run.status === 'complete',
);
console.log(good ? 'Within 5 s and 30 s on every run' : 'Too slow or incomplete');
process.exit(good ? 0 : 1);
