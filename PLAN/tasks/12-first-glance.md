# 12 First glance

## Goal

Someone who opens Himay sees a real ball of yarn, knows whose site this is, can choose light or dark, and can send a result to a friend.

## Done criteria

- At 2 device pixels no thread ends in a flat point, no hole shows the inside, the outline is round.
- The ball stays clearly lit while something is picked, and fills the room it has.
- A logo in the header, the tab, the home screen and link previews. One drawing, no copies that drift.
- A switch with light, dark and "like my device". It is remembered, and nothing flashes when the page opens.
- On a window 720 px high the action of the share panel is visible without scrolling. The video plays before it is saved.
- A video that one encoder cannot make is tried with the next. A failure says what to do.
- A covered window keeps the drawing in space.

## Out of scope

Words of findings (13), agents (14), new screens (15). Rules, egress, worker, masking.

## Read first

`packages/map/src/gl/yarn.ts`, `strands.ts`, `dress.ts`, `pace.ts`, `apps/web/app/share.tsx`, `use-film.ts`. Off-limits: `apps/cloud/src`.

## Steps

- [ ] 1. Round threads with depth of their own, a wound core, more points. Verify: look at 2x, light and dark, `pnpm check`
- [ ] 2. Light on the ball while something is picked, and its size. Verify: look
- [ ] 3. Logo, icons, link preview. Verify: look, build
- [ ] 4. Light, dark, device. Verify: e2e
- [ ] 5. Sharing. Verify: e2e at 720 px, Brave
- [ ] 6. Covered windows. Verify: unit test
- [ ] 7. Review with the design skills, `pnpm check`, `pnpm e2e`

## Decisions
