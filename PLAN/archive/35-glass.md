# 35: liquid glass over the balls

Asked by the owner on 2026-12-31, after the balls went online: "the liquid blurry glass must not remove". The new look had replaced it with cards of cream cloth. That was our mistake: glass was never part of what they wanted changed.

## What changed

- **Every card, bar and button is glass again**, drawn as the last step of the picture. The edge is a real lens: it bends the yarn behind it by the law of glass, red a little less than blue. Further in it blurs more and more. It throws a shadow with the light in it that went through.
- **Two kinds.** Milky with dark letters, deep with light ones. In the dark it turns milky when the table turns pale in front of a company, and back.
- **Something to look through.** The first try looked like blue plastic, because behind it there was only the table. So the loose end of the big ball now runs under the glass, and balls may lie partly under it.
- **It moves like a liquid.** A card flows out of the ball or button that was pressed and back into it. The address field flows to the top when a scan starts. The light in it follows the hand, and a press sends a wave through it.
- **Everywhere.** Phones, the flat drawing and `/connect` use the browser's own blur with the same two kinds. Shared pictures and videos have a pane of milky glass.
- The ring around the address field now lies around the whole glass instead of cutting through it.

## Found on the way

- Words stood at their final place before their card had arrived. They now travel with it and appear once it is nearly there.
- Contrast was measured on finished pictures, for every word on glass, in light and dark: red words on a list over yarn had 4.0:1. The lowest is now 4.5:1.
- The glass took a third of the time of a picture without a graphics card. Ten samples from a coarser picture look the same as eighteen and take a quarter less time.
- Without a graphics card, `saturate()` behind `blur()` cost a tenth of the pictures a second. There it is only blurred now, and its colour keeps the light in bounds.
- A shared picture took 7 s while the balls still moved: browsers put off `canvas.toBlob` until a page is idle. A small worker (`public/png.js`) makes the file now, in 0.3 s, which is also faster than before the glass (0.9 s).
- A computer that needs more than 0.14 s for a picture in space showed slow motion. It now takes up to eight steps between two pictures instead of four.

## Critique

- No graphics card here: how the glass feels at 60 pictures a second only a real computer shows. In software it adds about 0.25 s to the 0.75 s that a picture takes.
- In light mode, over plain cobalt, the inside of a card is one even colour. What makes it glass there is its edge and the yarn that passes under it.
- `impeccable`, `review-animations` and `ponytail-review` are not installed here, so the motion was judged by looking at films of it, picture by picture.
- The browser's own blur cannot bend what is behind it, so phones and the flat drawing have no lens at the edge.
