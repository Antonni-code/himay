# Handoff

- Active task: none. `PLAN/archive/03-rules-and-fixes.md` is done
- Branch / last commit: `phase/03-rules`, merged to `main`
- Last completed: phase 3, rules and fixes
- Verification (2026-12-24, final code): `pnpm check` 157 tests pass · `pnpm e2e` 12 of 12 · `pnpm attack` all held in both rounds, and the control round gets through as it should · `pnpm bench` 10 runs, all within 5 s for the first request and 30 s for the report, 3.9 s at worst in the runs shown · 300 requests: drawing work under 1 ms a frame, 3.5 ms at the 99th percentile
- Broken / mocked / uncommitted: nothing
- Next step: phase 4, sharing
- Read first: `PLAN/CONTEXT.md`, then the critique below

## Critique of phase 3

- "A first-time user finds the biggest problem in 10 seconds" is designed for, not measured. No real person has tried it.
- Impact numbers are our judgement, checked on a handful of pages. Expect to tune them.
- Heavy pictures get one finding each, up to 5. A page with many would read better with one finding about all of them.
- A cookie is judged by its name, a duplicate by its size, a repeated call by its masked address. All three say "possible", and can be wrong.
- Fix code is a pattern to follow. It names the file, but it does not know the site's framework.
- After a repair, the comparison takes most of the panel on a small screen and pushes what is left to do down.
- Fixed in passing: a second scan in the same tab could throw while the old map was still on screen.
- From phase 1 and 2, still open: busy pages often end as "partial" after 25 seconds, past about 15 owners the smallest lose their name on the map, and gVisor, ARM, macOS, Windows, IPv6, real phones, Safari, Firefox and screen readers are untested.
- `ponytail-review`, `security-audit` and the design skills were not run: they are not installed here.
