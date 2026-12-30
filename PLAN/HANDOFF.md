# Handoff

- Active task: none. The first release is v0.1.0 (2026-12-25), see Releases on GitHub. Ideas for a next round: the end of `PLAN/archive/15-flow.md`. Himay is online: https://himay.wbgkf9bxkm.workers.dev
- Branch: `main`. Every merge to `main` goes online. Its commit ids changed on 2026-12-25, so never merge an older branch into it
- Last completed: phase 31, one ball wound from many coloured yarns, spun from real fibres (`PLAN/archive/31-many-yarns.md`)
- Verification (2026-12-30): `pnpm check` passes, 306 tests. `pnpm e2e`, run in groups: 32 of 33 pass. "Three hundred requests stay smooth" fails on the computer used that day, drawn without a graphics card, and so does the code before phase 31. Five runs each, limit 8 ms. Scan p95: 6.7 to 10.9 before, 9.1 to 12.5 now, in the middle 10.0 and 9.8. Replay p99: 5.6 to 12.2 before, 6.2 to 15.3 now, in the middle 10.7 and 6.8. No attack tests: worker, egress and masking did not change
- Broken / mocked / uncommitted: the README film (`docs/himay.gif`) still shows the look before phase 22. Two unit tests can fail on a busy computer and pass alone: the 5 second one in `apps/worker/test/recorder.test.ts`, and "exits with 2" in `apps/cli/test/run.test.ts`, which expects the first of two missing files to be named first
- Next step: hear what the owner says about the many yarns. Once they like it, a new README film
- Read first: `PLAN/CONTEXT.md`, `PLAN/CLOUDFLARE.md`, then the critique below

## Not proven yet

- Nobody has timed whether a new user finds the biggest problem in 10 seconds.
- Whether a stranger understands the README film without words.
- Impact numbers are our judgement. Busy pages often end as "partial" at 25 seconds.
- Frame times on more than one real graphics card. On an Apple M5 the drawing in space keeps 60 pictures a second (median 16.7 ms, p95 17.7, measured before phase 31). Everything else was tested with software rendering.
- Safari, Firefox, a real phone, screen readers, gVisor, ARM, macOS, Windows and IPv6 are untested.
- `/mcp` was tested with the official client. The lines on `/connect` come from each maker's documentation, only Cursor's from a third-party guide. None was tried inside the tool itself.
- The command line tool runs from this repository. It is not on npm.
- Cloudflare: what its network promises about private addresses, and a name that turns private while its page is already open. The rest was seen on the live address.
- `security-audit` was not run: it is not installed here. Two reviews by hand took its place: the Cloudflare change, and in phase 17 everything that is public.
