# Design

A page starts as one ball of yarn and comes apart into everybody who had a hand in it.

`himay` is Filipino for separating something strand by strand, by hand.

**Direction: Balls** (owner, 2026-12-30, chosen over Knit and Rope after playing with all three). A saturated table, letters as large as the table, and real yarn on it. The big ball is the page, wound by its site with everybody's yarn. Taking it apart draws one yarn after the other off it, and every company winds its own into a ball of its own. So the picture answers one question before anybody reads a sentence: who else is in here, and how much of it is theirs. It replaced one ball with drops of water under liquid glass.

## The three materials

- **Yarn.** It is spun, not painted: fibres are twisted into three plies and more stand loose around them (`gl/fibres.ts`), once, when the page opens. Every winding of a ball looks at that one picture of it, so it is the same wool from far away and up close. A ball is nothing but bands of windings over each other (`wind.ts`): what comes off shows the winding under it, and no hole ever shows the inside. Heavier companies have larger balls, on the same scale for every page. All yarn gets its light from one lamp at the upper left (`gl/wool.ts`) and throws its shadow on the table and on the letters.
- **The table and its letters.** Cobalt, lit from the upper left. The letters are printed on it, so balls lie on them and throw shadows on them. They always say what the picture means right now: whose yarn is coming off, how many companies there are, what a lens found, who is under the pointer (`says.ts`). Each line takes the width of letters that fills its place best (`ink.ts`).
- **Cloth.** Everything one reads or presses is a card cut from cream cloth, with a seam along its edge (`cloth.css`). It lies on the table under the same lamp. Glass is gone.

Files are pins with round heads. They only stick in a ball while somebody looks at that company, a finding or a lens.

## Colour

| Token     | Light     | Dark      | Use                                      |
| --------- | --------- | --------- | ---------------------------------------- |
| `--table` | `#2a45c8` | `#16246e` | the table                                |
| `--type`  | `#f6e7c4` | the same  | letters on the table                     |
| `--wool`  | `#f3e2bd` | the same  | the site's own yarn                      |
| `--sheet` | `#fbf5e8` | `#211f2c` | cloth                                    |
| `--ink`   | `#23222b` | `#f6efdf` | text on cloth, and the one filled button |
| `--mute`  | `#5c5866` | `#bcb6c6` | second-level text on cloth               |
| `--acc`   | `#2a45c8` | `#aab8ff` | selection and links on cloth             |
| `--red`   | `#e8231a` | the same  | yarn that leaks                          |
| `--leak`  | `#c2170f` | `#ff8c7c` | words about leaks, and nothing else      |

`.cloth` has its own ink, because around it everything is cobalt. Light and dark follow the device. The button in the upper right corner changes it, and is forgotten once it says the same as the device again.

`--dye1` to `--dye12` (`yarn.css`) are what yarn is dyed in. A company gets its dye in the order in which it came. After twelve they start again, and the name always stands beside it: colour is a help, never the only sign. `--table1` to `--table12` is what the table turns into in front of the ball of each dye, with its name printed in the dye (3.8:1 or more, for letters this large). `--tone1` to `--tone12` are the same dyes on a card.

Red is never a dye. Never use it for errors, slow requests, missing protections or destructive buttons. The yarn of a confirmed leak is red through and through. A possible one has one red strand, shown while somebody looks at leaks, and words say it too.

Text on cloth keeps 4.5:1.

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
- They are there to be played with (`grip.ts`, `push.ts`). A ball stays under the hand that reaches for it: it comes up, turns with the hand, and the table says its name. Nothing ever rolls away from somebody who wants to press it. A press sinks it. A hand that holds it takes it along with its yarn, and lets it go at the speed the hand had. Only a hand that swipes past takes balls along a little.
- Opening a company takes the ball to the front, the table turns into its colour with its name printed on it, and its files stick in it as pins. Everybody else makes room.
- "Contacts" hangs every ball on the company that asked for it first. "Leaks" lets a light run along the red yarn, in the direction the data goes.
- Cards are laid down: they come from their own side, turned a little, and settle. In CSS only `transform` and `opacity` move: 160 ms for a press, 620 ms for a card.
- With reduced motion everything is simply there.
- Drawing stops when nothing moves. A slow computer shows fewer pictures of the motion, never slower motion.

## Layout

From 1240 px wide the table fills the window: words on the left (384 px), details on the right (404 px), address and lenses above, time below. From 900 px the details take the place of the words. Under that everything stacks, the table comes first, and the details come up from the bottom.

Balls keep their places by themselves (`homes.ts`): as far from each other as there is room, not where the site lies, and off the number as long as there are few.

Keys on the table: left and right between files, up and down between companies, Enter opens, Space replays, 1 to 3 change the lens. Escape goes back one step. The list can do all the table can.

## When a computer cannot do this

It draws with WebGL2 on the graphics card. A slow one gets fewer pixels first (`pace.ts`). One that has no real graphics card, still cannot follow, or has no WebGL2 gets the flat table on Canvas 2D (`flat/`), seen from straight above. Its balls have the same bands, dyes and lamp, worked out point by point. While they move they are as fine as there is time for in a picture, and they get sharp once they lie still. When a graphics card drops the drawing, the flat one steps in and the real one comes back by itself (`space.ts`).

`?draw=full` and `?draw=flat` choose for you, for tests and films.

## Shared pictures and videos

The panel shows the file itself, as large as the window allows, and the button for it never lies below the edge. A video is made as soon as somebody asks for one, then plays.

Same table, same yarn, same letters. The video starts with the whole ball, takes it apart, and then the cloth card comes up with one headline, at most two more findings and the numbers. The card is cream in dark mode too, because red words need it. Nothing to read sits where apps lay their buttons.

## Ways in and ways on

- The first screen has three ways in: an address, an example, and earlier scans of this browser. Only the names of earlier sites are kept, on the device, and "Forget" removes them.
- Every way out of a card is a button with a filled shape. Ink is for the one next step.
- Where a card goes on below its edge, an arrow says so until somebody scrolls.
- What was fixed is crossed out with a strand of yarn, one after the other. That is the whole celebration.
- Times are in seconds and sizes in KB or MB, nothing smaller.

## States

Empty, scanning, result, partial, refused, failed. In refused and failed the ball stays whole, because nothing was taken apart, and the table says "NOT OPENED". Partial counts only what the scan saw.

## Never

Beige on beige, purple gradients, grids of cards, emoji, generic hero sections, invented numbers, glass, yarn that ends in the air.
