# 01 Safe scanner and JSON

## Goal

Give it a public URL, get a valid report. Give it anything else, get a refusal. No screens yet beyond a plain status page.

## Done criteria

- `docker compose up`, then one command scans our demo page and prints JSON that passes the schema.
- First event within 5 s and a complete demo report within 30 s, measured on 10 runs.
- Every attack test in `PLAN/ARCHITECTURE.md` passes, with the proxy check switched off as well as on, to prove the firewall alone holds.
- No secret planted in the demo page appears in the database, the logs or the report.

## Out of scope

The map, plain-language findings, sharing, CLI and MCP packages, hosting.

## Files to read first / off-limits

`PLAN/ARCHITECTURE.md`: "One scan", "Keeping it from attacking anyone", "Data". Off-limits: see `PLAN/CONTEXT.md`.

## Steps

- [x] 1. Workspace, licence, lint, types, tests. Verify: `pnpm check`
- [x] 2. Schemas for recording and report, JSON Schema generated. Verify: `pnpm check`
- [x] 3. Demo page: slow picture, blocking chain, tracker, planted fake key, source map, duplicate. Verify: `pnpm demo` serves it
- [x] 4. Egress proxy and firewall. Verify: `pnpm check`, then `pnpm attack`
- [x] 5. Browser container with limits. Verify: `pnpm attack`
- [x] 6. Worker: queue, recording, masking, partial results. Verify: `pnpm check`
- [x] 7. API, live stream, rate limit. Verify: `pnpm e2e`
- [x] 8. Compose file, time 10 runs, write the critique. Verify: `docker compose up`, `pnpm bench`, `pnpm bench busy`

## Decisions

- Safety comes before recording, so no unsafe version ever exists in the history.
- The demo page is ours, so tests never load a stranger's site.
