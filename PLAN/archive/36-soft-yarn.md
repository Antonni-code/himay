# 36: the soft ball and the melting glass are back

Asked by the owner on 2026-12-31, about what had gone online that morning: the ball "is not the same interactive anymore no more dynamic and doesnt look like the yarn ball you made from prev version and the liquid glass is not the same anymore". Their picture of what they want is the start page of phase 32, commit `c6ec3a3`. The table, the giant letters and a ball for each company stay.

## What was wrong

- **The ball was a net of tubes.** Every winding was a mesh of its own, so where colours crossed, parts of threads stuck out and looked broken off. In phase 32 the ball was worked out for every pixel, with fibres. That is back, now for every ball on the table, with bands of any size and dye.
- **The glass had stopped being one liquid.** Panes lay 12 px and more apart and had hard rims. Now they lie 8 px apart and melt into each other, with a soft rim and the edges of a rainbow.
- **The ball only turned a little under a pointer.** Now it follows the hand exactly, rolls on after a throw, turns slowly while somebody is there, and the loose end winds up and runs out with it.

## What changed

- **Wool** (`spun.ts`, `skin.ts`, `gl/ball.ts`, `gl/strand.ts`): raw wool on the outside, everybody's dyes in the gaps. Loose yarn is made of the same wool.
- **The loose end** (`drape.ts`, `tail.ts`) comes up from the table, touches the ball at its outline and goes on over the front as a winding, in one piece.
- **A pointer pushes threads aside one by one** (`touch.ts`), a press sinks in. Neither bounces.
- **Glass** (`gl/glass.ts`, `ways.tsx`): the address and Scan are two drops that touch, and the ways in hang from them. Scan is honey. Over cobalt the glass is clear with light letters, by day too.
- **The flat drawing** (`flat/ball.ts`, `flat/cord.ts`) has the same wool on balls and loose yarn, and gives way to a finger in the same way.
- **Shared pictures and videos** have the clear glass too, instead of a milky card that looked grey.

## Found on the way

- Phase 32 itself cut threads where a pointer parted them: thin slivers, and seams through the bands below, because how far a band gave way depended on how many had given way above that very pixel. Now it is worked out once for each band, and whole threads move.
- `/connect` had its buttons on top of its headline while this was being built, because two parts of the page used the same class name. No test looks at that, only the pictures showed it.
- Closing a card with Escape after a click drew a white frame around the whole page: the ring for keyboard use. It now waits for a key that moves something.
- "See an example" had 3.2:1 where bright yarn runs under it. The lowest is now 5.1:1, on finished pictures, in light and dark.

## Critique

- No graphics card here. In software one picture takes 0.71 s instead of 1.0 s for phase 35, and 0.35 s for phase 32, which had one ball. How it feels at 60 pictures a second only a real computer shows.
- The flat drawing got slower: with 300 requests a picture takes 5.5 ms instead of 4.3 (median), 9.7 instead of 6.2 (95th percentile). Loose yarn is now wool and not a dashed line. It still fits in a sixtieth of a second.
- On phones and in the flat drawing the glass does not melt together: the browser's own blur cannot do that.
- `impeccable`, `review-animations` and `ponytail-review` are not installed here, so motion was judged on film.
