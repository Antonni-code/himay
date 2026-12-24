# Handoff

- Active task: Himay on Cloudflare's free plan. Built and tested on a computer, **not online yet**
- Branch: `phase/07-cloudflare`
- Verification (2026-12-24): `pnpm check` 187 tests pass · `pnpm e2e` 16 of 16 · `pnpm attack` holds, all rounds · on Cloudflare's local simulator: the demo shop gives the same requests and findings as Docker, plus the `favicon.ico` a full Chromium asks for, and nothing private answered any attack page
- Broken / mocked / uncommitted: nothing
- Next step: the owner connects a Cloudflare account (`PLAN/CLOUDFLARE.md`, "Put it online"), then the checks under "Not proven until it is online"
- Read first: `PLAN/CONTEXT.md`, `PLAN/CLOUDFLARE.md`, then the critique below

## Not proven yet

- Nobody has timed whether a new user finds the biggest problem in 10 seconds.
- Whether a stranger understands the README film without words.
- Impact numbers are our judgement. Busy pages often end as "partial" at 25 seconds.
- Safari, Firefox, a real phone, screen readers, gVisor, ARM, macOS, Windows and IPv6 are untested.
- The MCP server was tested with the official client, not inside every agent.
- The command line tool runs from this repository. It is not on npm.
- Cloudflare: the guardrails, the free plan's computing limits and the real browser. The local simulator has none of them.
- `ponytail-review`, `security-audit` and the design skills were not run: they are not installed here. The Cloudflare change had a separate security review instead: nothing reportable, two weak spots found and closed.
