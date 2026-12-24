# Handoff

- Active task: none. All five phases of the brief are built. `PLAN/archive/05-agents.md` is done
- Branch / last commit: `phase/05-agents`, merged to `main`
- Verification (2026-12-24): `pnpm check` 179 tests pass · `pnpm e2e` 16 of 16 · `pnpm bench` 10 of 10 within 5 s and 30 s (worst 0.58 s, 3.72 s) · 300 requests: 3.7 ms a frame at the 99th percentile. `pnpm attack` was last run for phase 3: egress, worker and masking have not changed since
- Broken / mocked / uncommitted: nothing
- Next step: the owner's choice. Suggested: watch three people use it, then a public server with gVisor
- Read first: `PLAN/CONTEXT.md`, then the critique below

## Not proven yet

- Nobody has timed whether a new user finds the biggest problem in 10 seconds.
- Whether a stranger understands the README film without words.
- Impact numbers are our judgement. Busy pages often end as "partial" at 25 seconds.
- Safari, Firefox, a real phone, screen readers, gVisor, ARM, macOS, Windows and IPv6 are untested.
- The MCP server was tested with the official client, not inside every agent.
- The command line tool runs from this repository. It is not on npm.
- `ponytail-review`, `security-audit` and the design skills were not run: they are not installed here.
