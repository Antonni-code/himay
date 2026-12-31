# Handoff

- Active task: none. The first release is v0.1.0 (2026-12-25), see Releases on GitHub. Ideas for a next round: the end of `PLAN/archive/15-flow.md`. Himay is online: https://himay.wbgkf9bxkm.workers.dev
- Branch: `main`. Every merge to `main` goes online. Its commit ids changed on 2026-12-25, so never merge an older branch into it
- Last completed: phase 36, the soft ball and the melting glass of phase 32 are back, on the table of phase 33 (`PLAN/archive/36-soft-yarn.md`)
- Verification (2026-12-31): `pnpm check` passes, 306 tests. `pnpm e2e`, run in groups: 37 of 38 pass. "Three hundred requests stay smooth" (limit 8 ms, flat drawing) fails on the computer used that day, which has no graphics card, before and after this phase: scan p95 7.4 to 10.2 before, 11.6 after. In a page of its own a picture takes 5.5 ms instead of 4.3 (median), 9.7 instead of 6.2 (p95), because loose yarn is wool there too. No attack tests: worker, egress and masking did not change
- Broken / mocked / uncommitted: the README film (`docs/himay.gif`) still shows the look before phase 22. Two unit tests can fail on a busy computer and pass alone: the 5 second one in `apps/worker/test/recorder.test.ts`, and "exits with 2" in `apps/cli/test/run.test.ts`, which expects the first of two missing files to be named first
- Next step: hear what the owner says about ball and glass on their own computer. Once they like the look, a new README film
- Read first: `PLAN/CONTEXT.md`, `PLAN/CLOUDFLARE.md`, then the critique below

## Not proven yet

- Nobody has timed whether a new user finds the biggest problem in 10 seconds.
- Whether a stranger understands the README film without words.
- Impact numbers are our judgement. Busy pages often end as "partial" at 25 seconds.
- Frame times on more than one real graphics card. On an Apple M5 the drawing in space keeps 60 pictures a second (median 16.7 ms, p95 17.7, measured before phase 31, and not yet for the balls and the glass since phase 33). Everything else was tested with software rendering.
- Safari, Firefox, a real phone, screen readers, gVisor, ARM, macOS, Windows and IPv6 are untested.
- `/mcp` was tested with the official client. The lines on `/connect` come from each maker's documentation, only Cursor's from a third-party guide. None was tried inside the tool itself.
- The command line tool runs from this repository. It is not on npm.
- Cloudflare: what its network promises about private addresses, and a name that turns private while its page is already open. The rest was seen on the live address.
- `security-audit` was not run: it is not installed here. Two reviews by hand took its place: the Cloudflare change, and in phase 17 everything that is public.
