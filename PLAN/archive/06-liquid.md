# 06 Liquid glass over real thread

## Goal

The owner wants a far more ambitious look: "all out", "dynamic", and "smooth liquid design blurry" that goes further than Apple's. Same product, same words, same rules for safety and access.

## Done criteria

- The ball, its threads and the marks are drawn as real things in space, on the graphics card, without a new library.
- Every pane is liquid glass that bends and blurs what is really behind it, melts into its neighbours and flows out of the button that made it.
- Text on glass keeps 4.5:1 in both themes, whatever is behind it.
- Phone, keyboard, reduced motion and reduced transparency work. The list can still do what the map can.
- Drawing stops when nothing moves. A computer that is too slow, or has no WebGL2, gets the flat map.
- The shared picture and video show the same thread.
- Reviewed with the design and motion skills that `AGENTS.md` names.

## Out of scope

Hosting and the security review. Egress, worker, masking and rules are untouched.

## Steps

- [x] 1. Read the skills, judge the old screens, choose the direction
- [x] 2. Thread, drops, glass and camera in `packages/map`. Verify: `pnpm check`
- [x] 3. Every screen in `apps/web`. Verify: look at each in light and dark, 1440, 1100 and 390 px wide
- [x] 4. Motion, looked at picture by picture with a stopped clock
- [x] 5. Reviews, fixes, browser tests. Verify: `pnpm check`, `pnpm e2e`
- [x] 6. `DESIGN.md`, README film

## Decisions

- `@fontsource-variable/mona-sans` 5.3.1 (OFL-1.1, 98 KB for Latin with the width axis) replaces Instrument Sans: headlines need a wide cut that stands up to the ball.
- Marks became drops, not dark balls: one big dark mark with a highlight on a ball of yarn looks like an eye.
- The frost adapts to what is behind it. A fixed one is either milky everywhere or unreadable over the ball.
- A browser that shows 30 pictures a second to save power is not a slow computer. `pace.ts` tells them apart by drawing coarser once and seeing whether that helps.
- In windows from 900 to 1239 px the details take the place of the words, or the map would be a strip.

## Critique

- Frame times on a real graphics card are not measured: the machine that built this has none.
- Liquid glass costs battery while something moves. It is still the rest of the time.
