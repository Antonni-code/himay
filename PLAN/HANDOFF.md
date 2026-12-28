# Handoff

- Active task: none. The first release is v0.1.0 (2026-12-25), see Releases on GitHub. Ideas for a next round: the end of `PLAN/archive/15-flow.md`. Himay is online: https://himay.wbgkf9bxkm.workers.dev
- Branch: `main`. Every merge to `main` goes online. Its commit ids changed on 2026-12-25, so never merge an older branch into it
- Last completed: phase 25, the real ball comes back by itself and can be played with (`PLAN/archive/25-ball-stays.md`)
- Verification (2026-12-28): `pnpm check` passes, 276 tests. `pnpm e2e`: all 33 pass. "Three hundred requests stay smooth", drawn without a graphics card: replay p99 mostly 5 to 7.5 ms, but about one run in four has a single picture over the limit of 8. No attack tests: worker, egress and masking did not change
- Broken / mocked / uncommitted: the README film (`docs/himay.gif`) still shows the look before phase 22. Two unit tests can fail on a busy computer and pass alone: the 5 second one in `apps/worker/test/recorder.test.ts`, and "exits with 2" in `apps/cli/test/run.test.ts`, which expects the first of two missing files to be named first
- Next step: phase 26, a scan that is satisfying to watch: one cord per outside service, a looser coil, drops that show their weight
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
