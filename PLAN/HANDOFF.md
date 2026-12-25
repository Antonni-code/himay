# Handoff

- Active task: none. Himay is online on Cloudflare's free plan: https://himay.wbgkf9bxkm.workers.dev (`PLAN/CLOUDFLARE.md`). The liquid look is done: `PLAN/archive/06-liquid.md`
- Branch: `phase/11-online`, merged to `main`. Every merge goes online
- Verification (2026-12-25): `pnpm check` 192 tests, `pnpm e2e` 18 of 18 in one run, drawing 300 requests p99 6.7 ms (flat drawing, no graphics card)
- Broken / mocked / uncommitted: nothing
- Next step: look at the new screens on a real phone and on a laptop with weak graphics
- Read first: `PLAN/CONTEXT.md`, `PLAN/CLOUDFLARE.md`, then the critique below

## Not proven yet

- Nobody has timed whether a new user finds the biggest problem in 10 seconds.
- Whether a stranger understands the README film without words.
- Impact numbers are our judgement. Busy pages often end as "partial" at 25 seconds.
- Frame times of the new drawing on a real graphics card. It was built and tested with software rendering only.
- Safari, Firefox, a real phone, screen readers, gVisor, ARM, macOS, Windows and IPv6 are untested.
- The MCP server was tested with the official client, not inside every agent.
- The command line tool runs from this repository. It is not on npm.
- Cloudflare: a name that changes its answer in between, and what its network promises about private addresses. The rest was seen on the live address.
- `security-audit` was not run: it is not installed here. The Cloudflare change had a separate security review instead: nothing reportable, two weak spots found and closed.
