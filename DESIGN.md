# Design

A page starts as one object and comes apart into what it is made of. The object is real, the words are quiet.

`himay` is Filipino for separating something strand by strand, by hand.

**Direction: Strand, under liquid glass** (owner, 2026-12-24). The object is one ball wound from many yarns that lies on a table, lit from the upper left. Raw wool is the site itself, and every outside service is a yarn of its own colour (owner, 2026-12-30). Taking a page apart draws the raw yarn off and lays it around the ball in one loose coil, the way a hand would. The site's own files are drops of water strung on that yarn in the order they were asked for. Every outside service has one cord that comes out of the ball, with its files like pearls on the end of it, so who gets what is the first thing you see. Everything you press or read floats above it on glass that behaves like liquid. Type: Mona Sans and JetBrains Mono.

## The three materials

- **Yarn** is what the page is made of. It is spun, not painted: 210 fibres are twisted into three plies and more stand loose around them (`fibres.ts`), once, when the page opens. Every place that shows yarn looks at that one picture of it, so it is the same wool from far away and up close, round at any size, with light, depth and a shadow on the table. The ball is nothing but bands of windings over each other (`ball.ts`): a winding that comes off is gone and shows the one under it, and no hole ever shows the inside. The outermost bands are raw wool, which is what a hand pulls off, and all the colours lie under them. It stops at a whole band, and the band that is left lies so that the yarn on the table goes on in it. The yarn that comes off is the yarn on the table: one piece, from its free end to the wool it still belongs to (`rope.ts`, `coil.ts`). The ball stays lit while something is picked. The yarn never shows where it ends on the ball: it goes round in the place of a winding and sinks between its neighbours. All wool gets its light from one place, `gl/wool.ts`. A loose end runs through the glass of the address field to the ball: typing an address tugs at it.
- **Drops** are the requests: water on yarn (`gl/drops.ts`). A drop is clear, enlarges the thread inside it, holds a window of light at the upper left and throws a warm spot on the table at the lower right. It is never a marble that lies beside the thread. Bigger means heavier. A rim alone is still loading, a groove means several small ones together.
- **Liquid glass** carries every word and every button. It is one body: panes that come close swell together, a pane that leaves stretches a neck before it lets go. The rim bends what is behind it, red a little less than blue. The middle is frosted, and only as thick as the words on it need.

Glass is never decoration. If nothing on it can be read or pressed, it is not there.

## Colour

| Token     | Light     | Dark      | Use                                |
| --------- | --------- | --------- | ---------------------------------- |
| `--bg`    | `#f1ede3` | `#12110f` | the table                          |
| `--sheet` | `#fffdf9` | `#211f1b` | the tint of the glass              |
| `--ink`   | `#17150f` | `#f3efe6` | text                               |
| `--mute`  | `#554f44` | `#b8b1a2` | second-level text                  |
| `--line`  | ink 14%   | ink 16%   | hairlines                          |
| `--yarn`  | `#6a6152` | `#cfc6b4` | thread and drops                   |
| `--acc`   | `#1d47c4` | `#a9bdff` | the one accent: actions, selection |
| `--leak`  | `#bf1f10` | `#ff7a68` | leaks, and nothing else            |

Light and dark follow the device. The button in the upper right corner changes it, and is forgotten once it says the same as the device again. The new light spreads from the button.

`--dye1` to `--dye7` (`yarn.css`) are what yarn is dyed in: ochre, petrol, plum, moss, rust, sky and lime. A service gets its colour in the order in which it was asked first (`dye.ts`), the next seven get the same dyes spun together with raw wool, and after fourteen they start again. The name always stands beside it: colour is a help, never the only sign. The lists show a short piece of the same yarn (`yarn.tsx`).

Two colours are never a dye: blue is what you picked, red leaks. Never use red for errors, slow requests, missing protections or destructive buttons. A confirmed leak is red through and through, a possible one has one red strand twisted into its yarn, and words say it too.

Text on glass keeps 4.5:1 whatever lies behind it. The shader measures the brightness behind each point and thickens the frost until it is enough (`need` in `gl/glass.ts`).

## Type

Mona Sans for sentences, set a little wide (104 to 118%) in headlines; mono with even digits for measured values. The first headline is up to 108 px, the headline finding 33 px, other findings 19 px, body 15 to 17 px, nothing under 13 px.

## Logo

A ball of yarn with one strand taken out, in the colour of the text, the strand in `--acc`. `apps/web/public/himay.svg` is the drawing, `mark.tsx` the same one inside the page, and a test keeps them alike. Never put it on glass of its own, tilt it or fill it with a gradient.

## Words

Findings are sentences a shop owner understands: "The main picture takes 2.8 s to appear", not "LCP exceeds threshold". Each one is told in the same order: what is happening, why it matters, what to do, who does it, how to check. Exact values and the words of the trade wait behind "Exact values" and "Myself". A test keeps them out of everything else.

"Things" and "files", not requests. "Contacts" are the companies a page talks to.

## Motion

- From the moment somebody presses Scan the ball rolls, like a real one that somebody gave a push (`roll.ts`, `way.ts`). Its end comes down from the address field, and the ball goes round on the table and leaves its yarn behind: what lies there lies still, and what moves is the ball. It turns exactly as far as its yarn runs off, gets smaller until a small core is left, and stays in the room there is. Nobody ever waits in front of a ball that lies still.
- The yarn on the table goes on in a winding that lies round the whole ball (`ring` in `ball.ts`). It leaves the ball low on its side in one bow. It never ends on the ball, and never has a kink.
- A drop swells where the yarn leaves the ball and rides on the yarn to its place. Drops keep their order and make room for each other.
- An outside service has one cord, however much it is asked for (`cords.ts`). The cord is its own yarn: it comes out of the ball itself, down to the table, sweeps round it the way the ball is wound, passes under the raw yarn and curls up at its end, tighter the longer it gets (`curl.ts`). The files hang on that end in the order they were asked for, the first one at the tip. Ten bend it over, eighty-eight make a spiral of pearls. Never a thread for every file: that looked like a broom.
- A drop that arrives gives its cord a push, and the yarn that carries the cord feels it. The name appears once the cord is drawn out far enough.
- A name stands beside its drops and off every thread (`labels.ts`, `sides.ts`). When a thread comes to lie under it, it fades out and comes back on another side. It never travels through its own drops.
- When everything is out, one light runs out from the ball over all of it, once, and lifts the yarn a little on its way. That is how a scan says it is done (`wave.ts`).
- In a replay a request leaves at the moment it started. While a page is first taken apart, requests leave one at a time in that same order (`pull.ts`, `way.ts`): eight a second when few wait, faster for a crowd. Going back winds the yarn up again.
- While a page is taken apart the table is tipped back, so that the coil is seen to lie on it. When everything is out it comes up straight, and is read like a map.
- Whoever picks something or changes the lens does not wait: then every thread is out at once.
- What leaks runs along the red cord as small drops, in the direction the data goes. "Contacts" shows threads only for the file one points at or has picked: who asked for it, up to the page, and what it asked for. All of them at once were a tangle.
- A new pane flows out of the button that made it. Its leading edge is pulled harder than the one that follows, so it stretches on its way, by 48 px at most: it never covers what one looks at. Words fade in when the glass has arrived.
- Yarn is there to be touched too (`comb.ts`). It is soft and heavy, not a rubber string: whatever lies near a pointer comes a little way to it, takes its drops along (`swing.ts`, `ripple.ts`), and lies back behind it. Nothing trembles. Whoever presses on a cord, its end or the yarn can pull at it. The further, the harder it gets, and when it is let go it goes back softly.
- A drop under a pointer swells by a sixth, and a press takes most of that away again (`swell.ts`). What it is stands on a small sheet over it with a dot in the colour of its yarn (`tag.ts`), which glides from one drop to the next. Only what is picked or has the keyboard gets a ring, and there is one ring at a time (`rings.ts`). A picked cord keeps its colour.
- Anywhere else a hand turns the thread in space, and it swings back to the front when the view changes. The pointer moves the light on the rims.
- The ball turns by itself for 7 seconds after somebody arrives. Then it lies still.
- It is there to be touched: a pointer rolls it and parts the yarn it passes over, a press sinks into it, and the windings close again slowly (`touch.ts`). Its own yarn holds it, so it rolls back until that runs off straight. Yarn never bounces (owner, 2026-12-30).
- One family of springs. In CSS only `transform` and `opacity` move: 160 ms for a press, 320 ms for a switch, up to 560 ms when a whole pane travels.
- With reduced motion everything is simply there. With reduced transparency the glass is nearly solid.
- Past 300 requests, the small ones of one owner share a mark with a groove in it, so it does not pass for one heavy file.
- Drawing stops when nothing moves.

## Layout

From 1240 px wide the map fills the window: words on the left (384 px), details on the right (404 px), address and lenses above, time below. From 900 px the details take the place of the words. Under that everything stacks and the details come up from the bottom, 56% high at most.

Keys on the map: left and right between requests, up and down between owners, Enter opens, Space replays, 1 to 3 change the lens. Escape goes back one step.

## When a computer cannot do this

It draws with WebGL2 on the graphics card. A slow one gets fewer pixels first (`pace.ts`). One that still cannot follow, or has no WebGL2, gets the flat map on Canvas 2D and the browser's own blur (`flat/`). Yarn, drops and ball follow the shaders line by line: the yarn is laid in short pieces cut from pictures of straight yarn (`strip.ts`), made from the same fibres, a drop enlarges the yarn it hangs on (`shine.ts`), and the ball is worked out by several threads, a few rows each (`crew.ts`), so that it is sharp while it moves. Nothing is missing but depth. Somebody who sees it must not be able to tell that it is the simple one. When a graphics card drops the drawing, the flat one steps in and the real one comes back by itself (`space.ts`). On a phone, panes that scroll with the page always use the browser's blur, because it moves with the finger.

`?draw=full` and `?draw=flat` choose for you, for tests and films.

## Shared pictures and videos

The panel shows the file itself, as large as the window allows, and the button for it never lies below the edge. A video is made as soon as somebody asks for one, then plays.

Same thread, same tokens, theme of the person who shares. One headline (29 px at 432 px wide), the map, at most two more findings, the numbers, the name. In a video the clock stands where the headline will be, and nothing to read sits where apps lay their buttons.

## Ways in and ways on

- The first screen has three ways in: an address, an example, and earlier scans of this browser. Only the names of earlier sites are kept, on the device, and "Forget" removes them.
- Every way out of a panel is a button with a filled shape. Blue is for the one next step, grey for the others.
- Where a panel goes on below its edge, an arrow says so until somebody scrolls.
- What was fixed is crossed out with a blue strand, one after the other. That is the whole celebration.
- Times are in seconds and sizes in KB or MB, nothing smaller.

## States

Empty, scanning, result, partial, refused, failed. In refused and failed the object stays whole, because nothing was taken apart. Partial counts only what the scan saw.

## Never

Purple gradients, grids of cards, emoji, generic hero sections, invented numbers, glass without a purpose, text on thread without glass between them.
