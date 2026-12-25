# 14 Guard

## Goal

People build sites with AI faster than they can read the code. Himay looks at the result before strangers do.

## Done criteria

- The online Himay speaks MCP at one address. Connecting is one line to paste, no copy of this repository, no install.
- A page in the app shows that line for the common tools, with a button to copy it.
- A tool `check_before_launch` answers "stop", "look" or "go", with the reason in one sentence and what to change.
- New rules for what AI-made sites get wrong, each seen in the recording only: a database key that opens everything, a development build that went live, calls to the maker's own computer left in, an AI key in the page. Each with a fixture that triggers it and one that does not.
- The same daily budget, limits and private-address rules as the screens. No tool can do more than the site.

## Out of scope

Anything active: guessing addresses, trying doors, signing in. Accounts, paid plans, watching a site every day (see ideas).

## Steps

- [ ] 1. The rules. Verify: `pnpm check`
- [ ] 2. MCP over HTTP on both servers. Read `PLAN/CLOUDFLARE.md` first. Verify: the official client, attack tests
- [ ] 3. `check_before_launch`. Verify: tests
- [ ] 4. The page to connect. Verify: look, e2e
- [ ] 5. Security review, `pnpm check`, `pnpm e2e`, `pnpm attack`
