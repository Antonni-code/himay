# 05 Command line, MCP server, README

## Goal

An AI agent or a build can scan a page, get findings it can act on, fix them and prove the fix, without a screen. The README explains the product with one moving picture.

## Done criteria

- `himay scan`, `himay compare` and `--fail-on`, with exit codes a build can use: 0 fine, 1 found something, 2 could not scan.
- MCP server over stdio with `scan_url`, `get_findings` and `compare_scans`. Structured results with a schema. Tested with the official client: scan, read, repair, scan again, compare.
- Text from a scanned page is marked as data in every answer, and cannot send control codes to a terminal.
- A README GIF, made from our own demo shop, that explains the product without text.
- Every point of the owner's "done means" is measured, or named as not measured.

## Out of scope

Publishing to npm. Scanning `localhost`: it would open a hole in the rule that private addresses are refused on every request. An agent scans a preview address instead.

## Files to read first / off-limits

`apps/web/api/api.ts`, `packages/rules/src/{handoff,compare}.ts`. Off-limits: `apps/egress`, `apps/worker`.

## Steps

- [x] 1. `packages/client` and `apps/cli`. Verify: `pnpm check`, `pnpm e2e`
- [x] 2. `apps/mcp`. Verify: `pnpm e2e`
- [x] 3. README with GIF. Verify: look at it
- [x] 4. Everything once, critique, "done means"

## Decisions

- `@modelcontextprotocol/server` 2.6.0 (Apache-2.0, 8.6 MB unpacked, three dependencies): the official library, so we do not write a protocol by hand. The matching client is only used by our tests.
- One key per Himay server in `~/.config/himay/keys.json`, readable by its owner only, so scan ids stay useful after a restart.
