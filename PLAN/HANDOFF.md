# Handoff

- Active task: Himay on Cloudflare's free plan. Built and tested on a computer, **not online yet**. The liquid look is done: `PLAN/archive/06-liquid.md`
- Branch: `phase/06-liquid`, merged to `main` with `phase/07-cloudflare` in it
- Verification (2026-12-24): `pnpm check` 191 tests, `pnpm e2e` 18 of 18 in one run, drawing 300 requests p99 6.7 ms (flat drawing, no graphics card)
- Broken / mocked / uncommitted: nothing
- Next step: the owner connects a Cloudflare account (`PLAN/CLOUDFLARE.md`, "Put it online"), then the checks under "Not proven until it is online". Look at the new screens on a real phone and on a laptop with weak graphics
- Read first: `PLAN/CONTEXT.md`, `PLAN/CLOUDFLARE.md`, then the critique below

## Not proven yet

- Nobody has timed whether a new user finds the biggest problem in 10 seconds.
- Whether a stranger understands the README film without words.
- Impact numbers are our judgement. Busy pages often end as "partial" at 25 seconds.
- Frame times of the new drawing on a real graphics card. It was built and tested with software rendering only.
- Safari, Firefox, a real phone, screen readers, gVisor, ARM, macOS, Windows and IPv6 are untested.
- The MCP server was tested with the official client, not inside every agent.
- The command line tool runs from this repository. It is not on npm.
- Cloudflare: the guardrails, the free plan's computing limits and the real browser. The local simulator has none of them.
- `security-audit` was not run: it is not installed here. The Cloudflare change had a separate security review instead: nothing reportable, two weak spots found and closed.
