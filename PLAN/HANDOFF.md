# Handoff

- Active task: none. `PLAN/archive/01-safe-scanner.md` is done
- Branch / last commit: `phase/01-safe-scanner`, merged to `main`
- Last completed: phase 1, the safe scanner and its JSON report
- Verification (2026-12-24, final code): `pnpm check` 116 tests pass · `pnpm e2e` 5 of 5 · `pnpm attack` all held in both rounds, and the control round gets through as it should · `pnpm bench` 10 demo runs, first request 0.7 s and report 3.9 s at worst · `pnpm bench busy` 20 runs, 0.7 s and 3.8 s at worst. The pool grew from 4 to 6 browsers after the attack and e2e runs, because 4 missed the 5 second limit in the busy run
- Broken / mocked / uncommitted: nothing
- Next step: phase 2, the live map
- Read first: `PLAN/CONTEXT.md`, then the critique below

## Critique of phase 1

- Many busy pages never go quiet for 2 seconds, so they run the full 25 seconds and end as "partial". A page that only polls should probably count as complete. Decide with real pages in phase 2.
- Six waiting browsers use about 85 MB each when idle and may use 1 GB each when busy. A small server should lower `BROWSER_POOL` and accept a wait of a few seconds under constant load.
- A hidden service is named only at the end, because its DNS alias comes from the egress proxy after the scan.
- Masking errs on the side of hiding: a long product code in an address can turn into `{token}`.
- The address as typed waits in the queue for a moment, so it can survive in PostgreSQL's own write-ahead files for a while. The tables are clean.
- The database password has a default. The network it sits on is closed, but a public server must set its own.
- Not tested: gVisor, ARM machines, macOS and Windows hosts, IPv6 networks.
- `ponytail-review` and `security-audit` were not run: they are not installed here.
