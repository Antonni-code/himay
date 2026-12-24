# Handoff

- Active task: none. `PLAN/archive/02-live-map.md` is done
- Branch / last commit: `phase/02-live-map`, merged to `main`
- Last completed: phase 2, the live map
- Verification (2026-12-24, final code): `pnpm check` 126 tests pass · `pnpm e2e` 10 of 10 · `pnpm attack` all held in both rounds, and the control round gets through as it should · `pnpm bench` 10 runs, first request 0.7 s and report 3.7 s at worst · 300 requests: drawing work 1 ms a frame, 5 to 7 ms at the 99th percentile over four runs
- Broken / mocked / uncommitted: nothing
- Next step: phase 3, rules and fixes
- Read first: `PLAN/CONTEXT.md`, then the critique below

## Critique of phase 2

- The result says what happened, not what matters most. Until phase 3 a first-time user will not find the biggest problem in 10 seconds.
- A leak is only an email address, a phone number or a known key so far. Identifiers sent to trackers are not red yet.
- Names such as `load` or `css` mean little in a chain. Show the owner beside them once findings use chains.
- With more than about 15 owners the smallest lose their name on the map. The panel and the list still have it.
- A page with one or two outside services leaves much of a wide screen empty.
- Speed was measured in this one Chromium, without a graphics card. Not tried on a real phone, in Safari or in Firefox, or with a real screen reader.
- From phase 1, still open: busy pages often end as "partial" after 25 seconds, a hidden service is named only at the end, and gVisor, ARM, macOS, Windows and IPv6 are untested.
- `ponytail-review`, `security-audit` and the design skills were not run: they are not installed here.
