# 15 Flow

## Goal

From arriving to "fixed" without a dead end, on a phone too.

## Done criteria

- "See an example" opens a real recorded scan of our demo shop at once. It costs no scan.
- Earlier scans of this browser are one press away.
- The time bar says what it shows. Panels show that they go on. Every way out looks like a button.
- After a fix: scan again is the obvious next step, and what was repaired is celebrated in the thread, not with confetti.
- Someone who has never seen Himay names the biggest problem within 10 seconds. The owner asks two people.
- README and its film show the new look.

## Steps

- [x] 1. The example. Verify: e2e
- [x] 2. Earlier scans. Verify: e2e
- [x] 3. Time bar, panels, ways out. Verify: look, 390, 1100 and 1440 px
- [x] 4. The moment something is fixed. Verify: look, frame by frame
- [x] 5. README, film, `pnpm check`, `pnpm e2e`

## Decisions

- The example opens at once instead of playing a scan. The replay button is there for who wants to see it load.
- The demo answers to `.example` names inside its own network, so the recording is real and needed no renaming.
- Nobody outside has been asked yet whether they find the biggest problem in 10 seconds. That needs two people.
- The answer "stop, look, go" stays with agents. On the screens it would say "before anyone visits" about sites that are already online.

## Ideas for later, not planned

- Watch a page every day and tell its owner when something new leaks. Needs a place to send word to.
- Check every preview before it is merged. The CLI can already do this in any build.
- A badge for a README: "looked at by Himay, nothing leaks". Honest only with a date on it.
- Scan several pages of one site. Needs more browser time than the free plan has.
