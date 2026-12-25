# 13 Plain words

## Goal

A person who has never opened developer tools understands each finding and knows the next thing to do. An expert still finds every exact value.

## Done criteria

- Every finding says, in this order: what is happening, why it matters to you or your visitors, what to do. Fields of their own in the schema, so the CLI and MCP say the same.
- The fix has a version for "I build it myself", "someone builds it for me" (a message to send) and "I build with AI" (a prompt to paste).
- Details of a request speak plainly ("Browsers keep it for a year"). Exact values wait behind one line.
- Red only where something leaks. Missing protections are not red.
- No word from the jargon list (header, cache, protocol, compression, render, payload, DNS, script tag …) outside the exact part. A test reads every rule's text for them.

## Out of scope

Languages other than English. AI-written explanations.

## Steps

- [x] 1. `why` for every rule, schema and fixtures. Verify: `pnpm check`
- [x] 2. The finding panel with the three ways to fix. Verify: look, e2e
- [x] 3. Plain request details. Verify: unit tests for the sentences
- [x] 4. The jargon test. Verify: `pnpm check`
- [x] 5. Reviews, `pnpm check`, `pnpm e2e`

## Decisions

- `fix.exact` holds the sentence for a developer, so `fix.summary` could become plain. Reports are kept for 30 days, so older ones without `why` and `exact` still open.
- "With AI" comes first and the choice is remembered on the device. The prompt tells the AI to look for the cause first, to say when it is not in the project, and never to print a key.
- Several findings can be copied at once, because people hand over the whole list.
- "Requests" became "things" in counts and "files" elsewhere. "Connections" did not fit three equal buttons on a phone, "Contacts" did.
- `himay scan --fail-on leaks` now fails on real leaks only, not on missing protections.
