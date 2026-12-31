# Design

A page starts as one ball of yarn and comes apart into everybody who had a hand in it.

`himay` is Filipino for separating something strand by strand, by hand.

**Direction: Balls** (owner, 2026-12-30, chosen over Knit and Rope after playing with all three). A saturated table, letters as large as the table, and real yarn on it. The big ball is the page, wound by its site with everybody's yarn. Taking it apart draws one yarn after the other off it, and every company winds its own into a ball of its own. So the picture answers one question before anybody reads a sentence: who else is in here, and how much of it is theirs. It replaced one ball with drops of water. The liquid glass of that look stays, now over the table (owner, 2026-12-31: "the liquid blurry glass must not remove"). The ball and the glass look and feel like those of phase 32, commit `c6ec3a3` (owner, 2026-12-31: "i want it like this"). Compare with that one before changing either.

## The three materials

- **Yarn.** It is spun, not painted: fibres are twisted into three plies and more stand loose around them (`spun.ts`), once, when the page opens. Every winding of a ball and every loose yarn looks at that one picture of it, so it is the same wool from far away and up close. A ball is nothing but bands of six windings side by side, over each other (`wind.ts`, `skin.ts`). It is worked out for every pixel from the outermost band inwards (`gl/ball.ts`), so one band always lies whole over the next, and no hole ever shows the inside. The outermost four bands of the big ball are the site's own wool, and the colours of the others show in the gaps between them. The loose end comes up from the table, touches the ball at its outline and goes on over its front as a winding (`drape.ts`). Heavier companies have larger balls, on the same scale for every page. All yarn gets its light from one lamp at the upper left (`gl/wool.ts`) and throws its shadow on the table and on the letters.
- **The table and its letters.** Cobalt, lit from the upper left. The letters are printed on it, so balls lie on them and throw shadows on them. They always say what the picture means right now: whose yarn is coming off, how many companies there are, what a lens found, who is under the pointer (`says.ts`). Each line takes the width of letters that fills its place best (`ink.ts`).
- **Liquid glass.** Everything one reads or presses lies under it. It blurs what is behind it, more and more from the edge inwards. The edge is as round as that of a real lens and bends the yarn behind it by the law of real glass, red a little less than blue (`gl/glass.ts`). It is thick: the lamp catches its rim softly, and light that went through it lies in its shadow. All panes are one body of liquid: neighbours lie 8 px apart, and there they swell and run together in a neck. So a bar is a row of drops, one for each thing in it, never one long plate. The one for the next step is a drop of honey: Scan, and nothing else beside it.

Glass with nothing behind it is only a blue plate. So the loose end of the big ball runs under it (`tail.ts`): under the address field on the first screen, under the words and the time bar in a result. Balls may lie partly under the glass at each side, and the letters on the table never do.

Files are pins with round heads. They only stick in a ball while somebody looks at that company, a finding or a lens.

## Colour

| Token     | Light     | Dark      | Use                                     |
| --------- | --------- | --------- | --------------------------------------- |
| `--table` | `#2a45c8` | `#16246e` | the table                               |
| `--type`  | `#f6e7c4` | the same  | letters on the table                    |
| `--wool`  | `#f3e2bd` | the same  | the site's own yarn                     |
| `--ink`   | `#1b1a29` | `#fdf8ec` | text on glass, and what is chosen on it |
| `--sheet` | `#fffaf0` | `#111c5a` | text on that button                     |
| `--go`    | `#ffc34d` | the same  | honey: the button for the next step     |
| `--on-go` | `#1d1638` | the same  | its word                                |
| `--mute`  | `#403d4d` | `#dde3fb` | second-level text on glass              |
| `--acc`   | `#1d2f9e` | `#ffd479` | selection and links on glass            |
| `--red`   | `#e8231a` | the same  | yarn that leaks                         |
| `--leak`  | `#940e07` | `#ffcabf` | words about leaks, and nothing else     |

There are two kinds of glass. **Deep** glass is clear and has light letters. It lies over cobalt, by day and by night. Over a pale table, which half the companies have, it turns into **milky** glass with dark letters. The view says which one it is (`data-pale`), and all colours on `.glass` follow from that. Both keep the light behind words within bounds, whatever lies there. Light and dark follow the device. The button in the upper right corner changes it, and is forgotten once it says the same as the device again.

`--dye1` to `--dye12` (`yarn.css`) are what yarn is dyed in. A company gets its dye in the order in which it came. After twelve they start again, and the name always stands beside it: colour is a help, never the only sign. `--table1` to `--table12` is what the table turns into in front of the ball of each dye, with its name printed in the dye (3.8:1 or more, for letters this large). `--tone1` to `--tone12` are the same dyes on glass.

Red is never a dye. Never use it for errors, slow requests, missing protections or destructive buttons. The yarn of a confirmed leak is red through and through. A possible one has one red strand, shown while somebody looks at leaks, and words say it too.

Text on glass keeps 4.5:1, measured on finished pictures, over yarn and letters too.

## Type

Mona Sans for everything, from condensed to expanded, black (900) and in capitals on the table, 650 to 820 in headlines, 400 to 500 in sentences. JetBrains Mono for values that are copied. Finding headlines are 19 to 33 px, body 15 to 17 px, nothing under 13 px.

## Logo

A ball of yarn with one strand taken out, in the colour of the text, the strand in `--strand`. `apps/web/public/himay.svg` is the drawing, `mark.tsx` the same one inside the page, and a test keeps them alike. Never tilt it or fill it with a gradient.

## Words

Findings are sentences a shop owner understands: "The main picture takes 2.8 s to appear", not "LCP exceeds threshold". Each one is told in the same order: what is happening, why it matters, what to do, who does it, how to check. Exact values and the words of the trade wait behind "Exact values" and "Myself". A test keeps them out of everything else.

"Things" and "files", not requests. "Contacts" are the companies a page talks to. The letters on the table say two or three words, never a sentence, and never a number that is not in the recording.

## Motion

- From the moment somebody presses Scan the ball rolls on the table until the first company comes. Nobody ever waits in front of a ball that lies still.
- A company's yarn runs off the big ball, over the table, and its own ball winds itself up at the end of it: it turns as far as yarn runs on and grows with every file. The big ball gets smaller by what has left it (`grow.ts`). Its name stands on the table meanwhile, for a second or so each.
- In a replay a file leaves at the moment it started. While a page is first taken apart, files leave one at a time in that same order (`pull.ts`): slow enough to see each company come in, faster for a crowd. Going back winds the yarn up again. Whoever picks something or changes the lens does not wait: then everything is out at once.
- Balls are heavy. They roll home, push each other away, never lie on top of each other and never bounce (owner, 2026-12-30). The yarn between them lies on the table, gives way to balls, and is taken up slowly when there is too much of it (`cord.ts`). It never shows an end.
- They are there to be played with (`grip.ts`, `roll.ts`, `touch.ts`, `push.ts`). The big ball on the first screen turns slowly while somebody is there. It follows a finger exactly, rolls on when it is thrown, and comes to rest without swinging back. Its loose end winds up and runs out as it turns. A pointer pushes the windings under it aside, thread by thread, and shows what lies below. No thread is ever cut. A press sinks into the wool. A ball stays under the hand that reaches for it: it comes up, turns with the hand, and the table says its name. Nothing ever rolls away from somebody who wants to press it. A hand that holds it takes it along with its yarn, and lets it go at the speed the hand had. Only a hand that swipes past takes balls along a little.
- Opening a company takes the ball to the front, the table turns into its colour with its name printed on it, and its files stick in it as pins. Everybody else makes room.
- "Contacts" hangs every ball on the company that asked for it first. "Leaks" lets a light run along the red yarn, in the direction the data goes.
- Glass flows (`panes.ts`). A new pane comes out of whatever was pressed, a button or a ball, and goes back into it. The edge in front is pulled harder than the one behind, so it stretches on its way and draws itself together when it arrives. It never goes too far and swings back. Words travel with it and can be read once it is nearly there. When a scan starts, the address field flows into the bar at the top.
- The light in the glass follows the hand, anywhere on the page. Where the hand presses, a wave runs through the glass (`glass.ts`). Then only the glass is drawn again, not the table.
- In CSS only `transform` and `opacity` move: 160 ms for a press.
- With reduced motion everything is simply there.
- Drawing stops when nothing moves. A slow computer shows fewer pictures of the motion, never slower motion.

## Layout

From 1240 px wide the table fills the window: words on the left (384 px), details on the right (404 px), address and lenses above, time below. From 900 px the details take the place of the words. Under that everything stacks, the table comes first, and the details come up from the bottom.

Balls keep their places by themselves (`homes.ts`): as far from each other as there is room, not where the site lies, and off the number as long as there are few.

Keys on the table: left and right between files, up and down between companies, Enter opens, Space replays, 1 to 3 change the lens. Escape goes back one step. The list can do all the table can.

## When a computer cannot do this

It draws with WebGL2 on the graphics card. A slow one gets fewer pixels first (`pace.ts`). One that has no real graphics card, still cannot follow, or has no WebGL2 gets the flat table on Canvas 2D (`flat/`), seen from straight above. Its balls and loose yarns have the same wool, bands, dyes and lamp, worked out point by point, and give way to a finger in the same way. While they move they are as fine as there is time for in a picture, and they get sharp once they lie still. When a graphics card drops the drawing, the flat one steps in and the real one comes back by itself (`space.ts`).

The glass over the flat table is the browser's own blur, with the same two kinds, rim and bounds (`glass.css`, `data-soft`). So it is on a phone, where cards scroll with the page and have to keep up with the finger, and on `/connect`. Whoever asks the device for less transparency gets glass that is nearly solid.

`?draw=full` and `?draw=flat` choose for you, for tests and films.

## Shared pictures and videos

The panel shows the file itself, as large as the window allows, and the button for it never lies below the edge. A video is made as soon as somebody asks for one, then plays.

Same table, same yarn, same letters. The video starts with the whole ball, takes it apart, and then a pane of glass comes up with one headline, at most two more findings and the numbers. Nothing to read sits where apps lay their buttons.

## Ways in and ways on

- The first screen has three ways in: an address, an example, and earlier scans of this browser. Only the names of earlier sites are kept, on the device, and "Forget" removes them.
- Every way out of a card is a button with a filled shape. Honey is for the one next step.
- Where a card goes on below its edge, an arrow says so until somebody scrolls.
- What was fixed is crossed out with a strand of yarn, one after the other. That is the whole celebration.
- Times are in seconds and sizes in KB or MB, nothing smaller.

## States

Empty, scanning, result, partial, refused, failed. In refused and failed the ball stays whole, because nothing was taken apart, and the table says "NOT OPENED". Partial counts only what the scan saw.

## Never

Beige on beige, purple gradients, grids of cards, emoji, generic hero sections, invented numbers, glass with nothing behind it, yarn that ends in the air.
