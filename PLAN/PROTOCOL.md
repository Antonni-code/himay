# Handoff protocol

Shared by every agent that works on this repo. The rules in `AGENTS.md` still apply.

## Start

1. Read `PLAN/CONTEXT.md`, then `PLAN/HANDOFF.md`, then the active task file.
2. Run `git status` and compare branch and commit with the handoff. If they differ, trust the repo and tell the user.
3. Read the files listed for the current step first. Read `PLAN/ARCHITECTURE.md` by section, not whole. Never read `PLAN/archive/` or off-limits paths unless the user asks.

## Token budget

- Targeted searches, no repo-wide dumps. Never print a recording, a report or a lockfile: query the fields you need.
- One screenshot sheet per check instead of many single pictures.
- After a failure, re-run only what failed. Run everything once, before a merge.
- No subagents unless the user asks.
- Keep `HANDOFF.md` under 25 lines and `CONTEXT.md` under 60, so a new session starts cheaply.

## Work

- One step at a time, smallest change that satisfies it. No unrelated refactors.
- Check a step off only after its verification passes. If it can't be run, say so and leave it unchecked.
- After EACH step, update the task checkbox and `HANDOFF.md`. A usage limit can cut a session off without warning.
- If the plan turns out wrong, update the task file and tell the user before continuing.
- Commit and push each finished task without asking (owner, 2026-12-24). Ask before adding dependencies the plan does not name, running migrations on real data or deleting files.
- Never write secrets or `.env` values into `PLAN/`. This repo is public.
- Only one agent works on the repo at a time.

## End of a phase

Run the tests, show screenshots, and write a critique of your own work. Merge, report to the owner, then start the next phase unless something needs their answer.

## Task file format (`PLAN/tasks/NN-task-name.md`)

Goal · Done criteria (testable) · Out of scope · Files to read first / off-limits · Checklist, each step with its verify command · Decisions (one line each, with the reason)

## HANDOFF.md format (overwrite, never append; under 25 lines)

Active task · Branch / last commit · Last completed · Files changed · Verification: command and result · Broken / mocked / uncommitted · Next step · Read first

## Finish

When all done criteria pass, move the task to `PLAN/archive/` and reset `HANDOFF.md`.
