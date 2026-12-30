# 33: a ball for every company

Asked by the owner on 2026-12-30: the page had no style and looked the same after every round of polish. Three new looks were made as prototypes one can play with: Knit, Balls and Rope. The owner chose Balls.

## What changed

- **The picture.** A cobalt table with letters as large as the table. The big ball is the page, wound with everybody's yarn. During a scan every company's yarn runs off it and winds itself into a ball of its own, while its name stands on the table. Afterwards the letters say how many companies there are.
- **Playing.** Balls can be pushed, taken along and thrown. One under the pointer comes up and says its name. A click opens it: the table turns into its colour, its name is printed large, and its files stick in it as pins.
- **Lenses.** Slow and Leaks put pins into the files in question and say in letters how many there are. Contacts hangs every ball on the company that asked for it first.
- **Cards** are cream cloth with a seam. The glass is gone, and so are drops, cords and coil.
- **Shared picture and video**, icons and the link picture show the same table.
- **Without a graphics card** the flat drawing now shows real windings too, worked out point by point. The example is there in 0.4 s instead of 9.5, and a shared video takes 15 s instead of 60.
- **Slow computers** showed the yarn in slow motion. Now they show fewer pictures of the same motion.
- `d3-force` is gone: there is one ball for each company, so our own few lines are enough.

## Found on the way

- Yarn caught between two balls trembled for ever after a company was opened, so drawing never stopped. It now comes to rest, and a test opens every company at three window sizes to make sure.
- The tests for this counted pictures in a list that stopped growing at 600. A page that never came to rest passed them.

## After the live check (phase 34)

- A ball rolled away from the pointer just before one could click it. It now stays under the hand that reaches for it. Two tests move a hand the way people do.
- Single points of small balls shone white where a sum fails at the edge of a thread (`sane` in `gl/yarn.ts`).
- The line under a short name could lie behind the time card.
- A page that talks to nobody kept its coloured ball in the flat drawing.

## Critique

- No graphics card here: how it feels at 60 pictures a second only a real computer shows.
- `impeccable`, `review-animations` and `ponytail-review` are not installed here, so the motion was judged by looking at films of it, picture by picture.
- With 12 companies and more, balls cover a part of the letters. The number stays free only while there are few.
- After twelve companies dyes repeat.
