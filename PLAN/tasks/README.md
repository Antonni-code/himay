# The round after going online

The owner used the live site and asked for more (2026-12-25): a logo, a light mode people can find, details that are right at real size, a video that can be shared, words without jargon with a fix anyone can follow, and Himay as a guard for people who build with AI. "Go all out", phase by phase, "don't overcomplicate things".

One rule for the whole round: every change must be something a person sees, understands or is protected by. No new screens unless a phase names one.

| Phase           | In one line                                                                             | File                                  |
| --------------- | --------------------------------------------------------------------------------------- | ------------------------------------- |
| 12 First glance | Real yarn, a logo, light and dark, sharing that works                                   | done, `../archive/12-first-glance.md` |
| 13 Plain words  | What it is, why it matters to you, what to do, in that order                            | done, `../archive/13-plain-words.md`  |
| 14 Guard        | Himay inside the tools people build with, no install, and checks for what AI gets wrong | done, `../archive/14-guard.md`        |
| 15 Flow         | From arriving to "fixed" without a dead end                                             | done, `../archive/15-flow.md`         |

## What was wrong, seen on the live site at real size

Found on a MacBook in Brave and in Chromium, 2026-12-25. The number is the phase that repairs it.

- 12: threads are flat ribbons, so where two cross they cut each other into points
- 12: holes show an empty ball, and its outline has corners
- 12: the ball goes dull as soon as anything is picked, and stays small where there is room
- 12: no logo and no icon in the tab (`/favicon.ico` answers 404)
- 12: light and dark follow the system, and nothing says so or changes it
- 12: "Make the video" lies under the edge of its panel on a laptop, and macOS hides the scroll bar, so nobody finds it. Making it works: 2.4 s on a laptop
- 12: a window that is covered or in the background counts as a slow computer and gets the flat map for good
- 12: a failed "Send it" says nothing
- 13: "Protocol", "Priority", "max-age=31536000, immutable", "Send these headers with every page"
- 13: missing headers are printed in the red that means "a leak"
- 13: "Report as JSON" is the only underlined action and means nothing to most people
- 14: connecting an agent needs a copy of this repository
- 15: whoever has no address at hand sees nothing of what Himay does
- 15: the time bar has no words, "Close" is grey text, and cut-off panels do not show that they go on
