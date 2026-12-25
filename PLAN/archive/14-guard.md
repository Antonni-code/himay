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

- [x] 1. The rules. Verify: `pnpm check`
- [x] 2. MCP over HTTP on both servers. Read `PLAN/CLOUDFLARE.md` first. Verify: the official client, attack tests
- [x] 3. `check_before_launch`. Verify: tests
- [x] 4. The page to connect. Verify: look, e2e
- [x] 5. Security review, `pnpm check`, `pnpm e2e`, `pnpm attack`

## Decisions

- One web address without a sign-in, because every sign-in is a reason to stop. The id itself carries the key, so nothing has to be remembered between two questions.
- Supabase's page key is made to be public: it is masked but not reported. The one that opens every table is.
- `Desk` is a Durable Object without storage, because a Worker on the free plan may compute for 10 ms only.
- "Stop" on the connect page is not red. Red stays for leaks.
- A database address is a finding only when it points to a public host. Its password is masked in any case.
- The review found no serious hole. Three small gaps it named are closed: `Origin: null`, database passwords in messages, longer keys of one service.
