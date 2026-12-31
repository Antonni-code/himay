# Project context

Himay turns one page load into a map: what loads, what it calls, what it leaks, why it is slow, how to fix it.

## Owner requirements

- One input, one button, no signup. First nodes within 5 seconds, a typical scan within 30.
- A first-time user finds the biggest problem within 10 seconds of the result.
- At most 3 findings in the verdict, ranked by impact, in plain words. Each links to evidence and has a fix.
- Works fully without an AI key. One `docker compose up`. MIT.
- Phases: (1) safe scanner and JSON, (2) live map, (3) rules and fixes, (4) sharing, (5) CLI and MCP. After each: tests, screenshots, self-critique, then the next one.
- The README shows a GIF that explains the product without text.

## Decisions

- Visual direction: Balls (owner, 2026-12-30, picked from three prototypes). A cobalt table, giant letters, and a ball of yarn for each company. It replaced Strand (2026-12-24). The liquid glass stays in every look, and ball and glass are to feel like commit `c6ec3a3` (owner, 2026-12-31).
- Our own egress proxy, because it must pin the checked address, count bytes per scan and report the DNS alias of each host.
- The proxy tunnels TLS and never opens it, so sites keep HTTP/2 and the timings stay fair.
- WebGL2 with our own shaders since phase 6, no 3D library. Canvas 2D stays as the flat fallback, and draws the same balls.
- Cards are plain elements of the page. `apps/web/app/glass.ts` tells the view where they lie, and it draws the glass there as the last step of the picture. Where it cannot, the browser's own blur does it (`data-soft`).
- Service owners come from `third-party-web` (MIT) plus our own list. DuckDuckGo's Tracker Radar is non-commercial, so we cannot ship it.
- Node and pnpm, not Bun: the scanner is built on Playwright, which targets Node.

- Playwright drives the page, but recording uses Chromium's own messages for every frame and worker, reached through the parent session. Playwright's request events do not say who asked for what.
- A scan's browser is thrown away by letting its container exit and Docker restart it. The worker therefore never needs the Docker socket, which would be root on the host.
- The API sits in front of Next.js in `apps/web/server.ts`, because it needs the caller's real address and long-lived streams.
- A scan is private by a key: a cookie in browsers, a bearer token elsewhere. Without it the answer is 404.
- Chromium says which script made a picture only while its debugger is on, and tracking pixels are pictures. So the recorder turns it on and tells it never to pause.
- The map has one ball per company, not one mark per request, so it needs no layout library and no second thread. d3-force went with phase 33.
- Red on the map comes from findings. A possible leak is one red strand in its yarn, and drawn only while someone looks at leaks, or a busy page would be red all over.
- The demo page `/repair/<anything>` is broken on the first visit and mended after it, so before and after can be tested for real.
- Shared pictures hide the site's name until asked, and never say where a leak is. A picture of a leak must not be a map to it.
- `scan()` takes any browser through `Tab`: `open-tab.ts` is Playwright for Docker, `apps/cloud/src/tab.ts` speaks Chromium's protocol over one WebSocket, because Playwright is too big for a free Worker's computing time.
- The demo shop borrows public-looking addresses on a closed Docker network, so no safety rule has a "test mode".

## Learned from trial loads (2026-12-24, five public pages)

- Pages ranged from 125 to over 5,000 requests, and one never finished in 30 seconds. "Partial" is an everyday state, and the map must group past about 300 marks.
- `third-party-web` did not know most of the outside hosts on the shop page. An unknown owner is shown as unknown.
- A marketing service was hiding behind the shop's own subdomain. Only its DNS alias showed it.
- The trial went through a proxy that forces HTTP/1.1, which exaggerates waiting. Do not reuse those timings.

## Open questions, with the default we use until answered

1. May the CLI scan `localhost` on the developer's own machine? Default: no. It would open a hole in the network rule that refuses private addresses. A preview address works.
2. ~~Will there be a public hosted Himay?~~ Yes, on Cloudflare's free plan with Cloudflare's own browser (owner, 2026-12-24, over a paid container for about $5 a month). See `CLOUDFLARE.md`.
3. "Before consent" depends on the visitor's country. Default: scan from where the server is, print the country on the report, never click a banner.
4. How long are reports kept? Default: 30 days, then deleted.

## Folder map

`apps/web` (screens, API) · `apps/worker` (records, masks) · `apps/browser` (starts Chromium) · `apps/egress` (way out) · `apps/cloud` (Himay on Cloudflare) · `apps/demo` (our shop and hostile pages) · `packages/schema` · `packages/map` (layout, springs, drawing, film) · `packages/rules` (findings, verdict, comparison) · `packages/address` (which addresses are public) · `packages/store` (database, queue) · `packages/client` (talks to a running Himay) · `apps/cli` · `apps/mcp` · `attack` (attack tests, benchmark) · `e2e` · `docker` · `docs` (the README film) · `PLAN`.

## Off-limits

`.env*` (except examples), `node_modules/`, `dist*/`, `.next/`, `PLAN/archive/`
