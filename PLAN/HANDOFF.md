# Handoff

- Active task: none. The first release is v0.1.0 (2026-12-25), see Releases on GitHub. Ideas for a next round: the end of `PLAN/archive/15-flow.md`. Himay is online: https://himay.wbgkf9bxkm.workers.dev
- Branch: `main`. Every merge to `main` goes online. Its commit ids changed on 2026-12-25, so never merge an older branch into it
- Last completed: phase 23, the ball itself unravels (`PLAN/archive/23-one-yarn.md`)
- Verification (2026-12-28): `pnpm check` passes, 259 tests. `pnpm e2e`: all 30 pass. "Three hundred requests stay smooth" passed 9 of 9 runs, p99 under 7 ms, the limit is 8. No attack tests: worker, egress and masking did not change
- Broken / mocked / uncommitted: nothing known
- Next step: the owner's choice
- Read first: `PLAN/CONTEXT.md`, `PLAN/CLOUDFLARE.md`, then the critique below

## Not proven yet

- Nobody has timed whether a new user finds the biggest problem in 10 seconds.
- Whether a stranger understands the README film without words.
- Impact numbers are our judgement. Busy pages often end as "partial" at 25 seconds.
- Frame times of the new drawing on a real graphics card. It was built and tested with software rendering only.
- Safari, Firefox, a real phone, screen readers, gVisor, ARM, macOS, Windows and IPv6 are untested.
- `/mcp` was tested with the official client. The lines on `/connect` come from each maker's documentation, only Cursor's from a third-party guide. None was tried inside the tool itself.
- The command line tool runs from this repository. It is not on npm.
- Cloudflare: what its network promises about private addresses, and a name that turns private while its page is already open. The rest was seen on the live address.
- `security-audit` was not run: it is not installed here. Two reviews by hand took its place: the Cloudflare change, and in phase 17 everything that is public.
