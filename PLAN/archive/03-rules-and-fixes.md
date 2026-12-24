# 03 Rules and fixes

## Goal

The result opens with at most three sentences that say what is wrong, worst first. Each leads to its evidence on the map and to a fix a person or an agent can apply, and a rescan shows whether it worked.

## Done criteria

- Every rule is a pure function with a fixture that triggers it and one that does not. The same recording gives the same findings.
- Every finding names its requests, is confirmed or possible, and has a fix and a way to check it.
- The verdict holds at most 3 findings, at most 2 from one lens. The rest sit under "smaller findings".
- "Copy fix for an agent" gives JSON that stands on its own. Text taken from the page is marked as untrusted in it.
- Scanning again shows what is fixed, still there and new, and the numbers before and after.
- On the demo shop the planted key and the sent email address come first.

## Out of scope

AI explanations, sharing, CLI and MCP.

## Files to read first / off-limits

`PLAN/ARCHITECTURE.md`: "Rules". `packages/schema/src`. Off-limits: `apps/egress`.

## Steps

- [x] 1. Report shape: findings with requests and fix, how big each picture is shown. Verify: `pnpm check`, `pnpm attack`
- [x] 2. `packages/rules`: rules, verdict, comparison. Verify: `pnpm check`
- [x] 3. Verdict, finding details, lenses and red threads on the scan page. Verify: `pnpm e2e`
- [x] 4. Scan again, before and after. Verify: `pnpm e2e`
- [x] 5. Real pages, critique. Verify: everything once

## Decisions

- Rules run in the worker after masking, so a finding cannot hold a value we promised not to keep.
- Red on the map comes from findings. A possible leak is dashed and only drawn while someone looks at leaks, or a busy page would be red all over.
