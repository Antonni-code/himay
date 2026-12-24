# Design

A page starts as one object and comes apart into what it is made of. Everything around that is quiet.

`himay` is Filipino for separating something strand by strand, by hand.

**Direction: Strand** (owner, 2026-12-24). The object is a ball of thread. The site's own requests stay in the core; outside services are pulled out, one bundle per owner, so who gets what is the first thing you see. Type: Instrument Sans and JetBrains Mono.

## Colour

| Token     | Light     | Dark      | Use                                |
| --------- | --------- | --------- | ---------------------------------- |
| `--bg`    | `#f6f3ec` | `#131210` | page                               |
| `--sheet` | `#fffdf8` | `#1d1b18` | details panel                      |
| `--ink`   | `#1b1916` | `#ece8df` | text, requests                     |
| `--mute`  | `#69645a` | `#a19b8e` | second-level text                  |
| `--line`  | `#d9d4c7` | `#34312b` | hairlines                          |
| `--acc`   | `#2c4d96` | `#9db4f0` | the one accent: actions, selection |
| `--leak`  | `#c4261b` | `#ff6656` | leaks, and nothing else            |

Never use red for errors, slow requests or destructive buttons. A possible leak is dashed, a confirmed one is solid, and words say it too.

## Type

Sans for sentences, mono for measured values. Page heading and headline finding 25 px, other findings 19 px, body 15 to 16 px, nothing under 13 px.

## Words

Findings are sentences a shop owner understands: "The main picture takes 2.8 s to appear", not "LCP exceeds threshold". The exact term belongs in the evidence.

## Motion

- A request leaves the object at the moment it started. An empty mark is still loading, a filled one has arrived.
- A dot travels along a red thread in the direction the data goes.
- Past 300 requests, the small ones of one owner share a mark with a ring in it, so it does not pass for one heavy file.
- Springs, one stiffness family. With reduced motion everything appears in place and nothing travels.
- Drawing stops when nothing moves.

## Layout

From 900 px wide the map fills the window: words on the left (340 px), details on the right (380 px), lenses and time below. Under that everything stacks and the details come up from the bottom, 58% high at most.

Keys on the map: left and right between requests, up and down between owners, Enter opens, Space replays, 1 to 3 change the lens. Escape goes back one step.

## Shared pictures and videos

Same tokens, theme of the person who shares. One headline (29 px at 432 px wide), the map, at most two more findings, the numbers, the name. In a video the clock stands where the headline will be, and nothing to read sits where apps lay their buttons.

## States

Empty, scanning, result, partial, refused, failed. In refused and failed the object stays whole, because nothing was taken apart. Partial counts only what the scan saw.

## Never

Purple gradients, glass, grids of cards, emoji, generic hero sections, invented numbers.
