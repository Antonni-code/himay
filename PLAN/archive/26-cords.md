# Phase 26: Cords

## Goal

A scan that is satisfying to watch (owner, 2026-12-28: "still not enough look when it scan so weird and not satisfying", "always go beyond surprise me!"). On a page with 88 fonts from one service, 88 threads left the yarn side by side and looked like a broom, and what hung on them looked like a target.

## Done criteria

- One sees a hand draw the yarn out of the ball, not a picture that grows.
- One cord for every outside service, whether it is asked once or 88 times.
- Heavy files are seen at once, and the order of loading can be read along every line.
- The end of a scan is an event.
- 300 requests stay under 8 ms a picture (p99), and drawing stops when nothing moves.

## Out of scope

The recorder and its events, the panels, the README film.

## Files

`packages/map/src`: `rope.ts`, `coil.ts`, `way.ts` (the long yarn), `cords.ts`, `curl.ts` (the services), `dew.ts` (drops on any line), `links.ts` (who asked for what, was `branch.ts`), `wave.ts` (the light at the end), `measure.ts`, `cord-look.ts`, `layout.ts`, `names.ts`. Off-limits: worker, egress, masking.

## Checklist

- [x] 1. Film the old scan on a made-up page with 88 fonts, and look at what is wrong
- [x] 2. The yarn is fed at one place and pushed on. Verify: `packages/map/test/yarn.test.ts`
- [x] 3. Cords that leave the yarn and curl up. Verify: `packages/map/test/cords.test.ts`
- [x] 4. "Contacts" draws who asked for what
- [x] 5. The light at the end
- [x] 6. Look at it: 88 fonts, the demo shop, 800 requests with 114 services, own files only, leaks, lenses, phone, light and dark, flat map, replay, reduced motion, shared picture and video, the ball up close
- [x] 7. `pnpm check` and `pnpm e2e`

## Decisions

- Everything hangs on a line and is counted in pixels from the free end of that line. The long yarn and the cords are the same thing to a drop, so one piece of code moves all of them.
- The end of a cord curls inwards. A spiral takes the least room for its length, so ten times as many files need about twice the room.
- Layout places one circle for every service now, not one for every file.
- The yarn is fed from the ball and pushed along its way, instead of being laid down from the ball outwards. What lies already moves on, as it does under a hand.
- Pulls come about once a second, and only while we wait for the page. What the page asks for always goes first.
- The light runs once at the end and never during the scan, so that it means something.
- Contacts are blue: they are what somebody picked. Red stays for leaks.
- Without motion the drops used to be placed before the yarn was laid, and all of them ended up at its free end, also in the shared picture. Now both give the same as the film does at its end, and a test compares them.
- Bands on the ball stood off its outline with a gap under them. The gap shows shaded wool now.
