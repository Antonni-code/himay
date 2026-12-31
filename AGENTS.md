# AGENTS.md

Himay: paste a URL, see what the page really loads, calls and leaks, why it is slow, and how to fix it. Open source, MIT.
Start every task with `PLAN/PROTOCOL.md`.

## Stack

Next.js 16 · TypeScript strict · Playwright worker (Chromium) · PostgreSQL with pg-boss as the queue · WebGL2 for drawing, our own shaders and our own physics, with a flat Canvas 2D table where that is missing · Zod for schemas · Vitest · Biome · pnpm workspaces on Node 24.
One `docker compose up` starts everything. No paid service is required, and no AI key.

- Check current official docs before using a library, a browser flag or a Docker option.

## Structure

- `packages/schema`: the recording, finding and report shapes. JSON Schema is generated from here.
- `packages/rules`: pure functions, recording in, findings out. No network, clock or randomness.
- `packages/map`: the table, its balls of yarn, how they move, and drawing. No React. `src/gl` holds the shaders for yarn, table and the liquid glass over them, `src/flat` the same picture for computers without a graphics card.
- `apps/web`: screens, API and live stream. Never opens a scanned URL itself.
- `apps/worker`: drives the browser, records, masks, runs rules.
- `apps/egress`: the only way out to the internet.
- `apps/browser`: starts one Chromium for one scan. `apps/demo`: our own shop and hostile pages.
- `apps/cloud`: the same Himay on Cloudflare's free plan and browser, without `apps/egress`. Read `PLAN/CLOUDFLARE.md` first.
- `packages/address`: which addresses are public. `packages/store`: database and queue.
- `attack`: `pnpm attack`, `pnpm bench` and `pnpm example`, which records the scan behind "See an example". `e2e`: `pnpm e2e`. Both need `pnpm stack` running.
- `apps/cli`, `apps/mcp`: thin wrappers around `packages/client`, which talks to a running Himay. Text from a page goes through `plain` or `clean` before it reaches a terminal or an agent.
- Source files: 200 lines or fewer (generated files, migrations, fixtures and lockfiles excepted).
- New dependency: state why, its size and its licence first. It must be compatible with MIT.

## Safety: never weaken these

- http and https only. Private, loopback, link-local and cloud metadata addresses are refused on every request and redirect, at the network level. A check in the app alone does not count. On Cloudflare that level is Cloudflare's guardrails, which we cannot prove (owner, 2026-12-24); never loosen `apps/cloud/src/limits.ts`.
- The browser has no route out except `apps/egress`, holds no secrets and cannot reach the database.
- Passive only: no logins, form submission, clicks on consent banners, fuzzing or exploitation.
- Mask secrets in the worker, before anything is stored or logged. Store the kind and the place, never the value.
- Reports are private unless the person shares them.
- A change to `apps/egress`, `apps/worker` or masking needs the attack tests to pass, with the result in the pull request.

## Findings

- Every finding comes from a rule, points at request ids in the recording and is `confirmed` or `possible`. AI may explain a finding, never add, remove or rank one.
- Every rule has a fixture that triggers it and one that does not.
- Lab values are always labelled as lab values. No number on screen that is not in the recording.
- Do not name a real scanned site in code, fixtures, screenshots or docs. Use our own demo page.

## Motion and UI

- `DESIGN.md` holds the tokens. Reuse before writing new.
- Motion must explain something. Drawing stops when nothing moves. Respect reduced motion.
- Touch targets 44 px or more, contrast 4.5:1 or more, keyboard works everywhere, the list view can do what the map can.

## Skills

- UI: `ui-ux-pro-max` once for `DESIGN.md`, then build, `impeccable`, `web-design-guidelines`, motion last (`emil-design-eng`, `animate`, `review-animations`).
- Before committing substantive work: `ponytail-review`. Egress, worker, masking and migrations: `ponytail` ultra plus a scoped `security-audit`.
- Not installed: name it, state its token cost and ask before installing. Project only.
- The owner approved the ones above (2026-12-24). They live in `.claude/skills/`, which is not committed. Clone and copy the folders: `pbakaus/impeccable` (Apache-2.0), `nextlevelbuilder/ui-ux-pro-max-skill`, `vercel-labs/agent-skills` (`web-design-guidelines`), `emilkowalski/skills` (`emil-design-eng`, `animate`, `choreograph`, `review-animations`), `DietrichGebert/ponytail` (`ponytail-review`), all MIT.

## Git

- Branch per phase or task, named `phase/02-live-map`. Commit and push each finished task. When the checks pass and nothing is waiting on the owner, merge to `main` with a pull request (owner, 2026-12-24: no need to ask each time).
- No GitHub Actions. Run `pnpm check` and `pnpm e2e` yourself before every merge and write the results in the pull request.
- Message: `Action (Status) : area - short outcome`. No co-author or generated-by lines.
- Author and committer are the owner, never an AI tool (owner, 2026-12-25). In a fresh clone set `user.name` and `user.email` before the first commit.
