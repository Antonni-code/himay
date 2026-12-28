# Phase 28: From close up

## Goal

Phase 27 looked right at its own size. Enlarged, on a screen with two pixels for each one of the page, three things did not: fibres on light paper were dark, hard ticks, a cord began with a blunt cut on top of the yarn, and the yarn threw a hard grey band instead of a shade. The speed test with 300 requests also had single slow pictures.

## Done criteria

- The flat drawing and the one in space, enlarged side by side, differ in nothing but depth.
- "Three hundred requests stay smooth" passes every time it is run.

## Checklist

- [x] 1. Fibres in the colour of the yarn, finer towards their tip, leaning both ways, in both drawings (`gl/yarn.ts`, `flat/strip.ts`)
- [x] 2. Cords come out from under the yarn, as they do in space (`draw.ts`)
- [x] 3. The shade of thick yarn gets lighter towards its edge (`flat/yarn.ts`)
- [x] 4. The slow pictures. Verify: `e2e/map.e2e.ts`, run four times
- [x] 5. `pnpm check` and `pnpm e2e`

## Decisions

- The slow pictures were not slow to draw. The page used 3 ms and then stood still for up to 17 more, because the browser cleared away what the drawing had left in memory: 1.8 MB for every picture, most of it from choosing places for names. Now it is half of that.
- So the loops that run thousands of times for a picture (`labels.ts`, `names.ts`, `curl.ts`, `rope.ts`, `drops.ts`) make no small lists and objects. `[a, b] = [x, y]` is fine anywhere else.
- The canvas of the ball keeps its size while the ball gets smaller, and is cleared before every picture. Without that, what was left of the larger ball drew a faint box beside it (phase 29).
