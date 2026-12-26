# Himay on Cloudflare

A second way to run Himay, on Cloudflare's free plan and its own browser, Browser Run (owner, 2026-12-24). Docker stays the first way and the one with the stronger lock. Both use the same screens, recorder, masking and rules.

```
person ─► screens (files)
agent ──► Worker /mcp ─► Desk (one per question, keeps nothing) ─► the same API
      └─► Worker /api ─► Door (one for all): turns, day's budget
                    └──► Scan (one per scan): drives the browser, masks, runs rules, stores, streams
                              └──CDP──► Browser Run ─► internet
```

## Put it online

1. In the Cloudflare dashboard: **Workers & Pages**, **Create application**, **GitHub**, pick `himay`.
2. Name `himay` · root directory `apps/cloud` · build command `pnpm run build` · deploy command `npx cf deploy --prebuilt`. Switch off builds for other branches.
3. **Save and Deploy**. From then on every merge to `main` goes online.

Or from a computer: `npx cf auth login`, then `pnpm --filter @himay/cloud run deploy`.

It is online since 2026-12-25 at https://himay.wbgkf9bxkm.workers.dev.

## What the free plan gives

| Limit                                             | What it means here                                                                                     |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| 10 browser minutes a day                          | About 17 long scans or 60 short ones, for everyone together. Then "used up" until midnight UTC         |
| One new browser every 20 seconds, three at a time | `Door` starts scans 21 seconds apart. Nobody waits longer than 65 seconds, they are asked to come back |
| 50 calls to the outside per scan                  | At most 42 name lookups. On a page with more hosts, some have no alias and no private-address label    |
| 10 ms of computing per request                    | The Worker only checks and forwards. `Scan` and `Desk` do the work, with 30 seconds of their own       |

One person may scan five times a minute, one at a time, and use 200 seconds of browser time a day, a third of it. A turn counts as 5 seconds at least, also when no browser was needed. Someone with several internet connections can still use up the day. Agents that run on their maker's servers, such as the Claude app, share an address there and so share these limits.

Reports are kept for 30 days, the few that are longer than a million letters for 3. The free plan's 5 GB and 100,000 requests a day count for a whole Cloudflare account, so Himay is best alone in one. Nothing costs money: at a limit it stops.

`Door` also keeps two totals and the day they began: scans that gave a report, and browsers that started one. `GET /api/count` answers them, the first screen shows them. A browser without our cookie is new. Agents and the command line count as scans only. Nothing else is kept, so nobody can be found in it.

Cloudflare's log of every request is off, because it would hold visitors' addresses. What Himay writes to the log itself names nobody.

Browser Run always says that it is a bot, so more sites turn it away than turn away Himay on your own computer.

Its browser opens https pages only (seen on 2026-12-25, Cloudflare does not document it). A site that has no https, or sends the visitor back to http, ends as `http-only`. Himay on your own computer does scan it. Chromium's policy `HttpsOnlyMode: force_enabled` gives the same behaviour locally.

## Who refuses private addresses

There is no `apps/egress` here. Three things take its place, weakest last:

1. **Cloudflare's guardrails**, outside the browser. Only names that end with a letter are allowed, which leaves out every address in numbers, and `localhost`, `*.local`, `*.internal`, `*.lan` and `*.home.arpa` are denied. The allow-list also turns off WebRTC around Cloudflare's proxy.
2. **A stop inside the browser** (`LOOK_AT`, `mayOpen`), on every request and redirect, for the same addresses.
3. **A look at the name** (`leadsOut`) before any whole page opens, also after a redirect or in a frame.

What this cannot do, and Docker can:

- Pin the checked address. The browser looks the name up again by itself, so a name that changes its answer in between passes 3. Cloudflare's network then has to stop it, and did when we tried.
- Stop a picture, script or call to an ordinary name that leads to a private address. It is noticed and its answer is left out of the report, but it was sent. Whether it arrives is up to Cloudflare's network.
- Stop a WebSocket in the browser. Only 1 covers it.

So on Cloudflare the rule "refused at the network level" is Cloudflare's promise and not our proof. Nothing of ours can be reached that way: the browser runs at Cloudflare, next to no server of the owner.

## Seen on the live address

The local simulator has no guardrails, so this needs the real thing. Repeat it after changes to `limits.ts` or `tab.ts`: `POST /api/check` with `content-type: application/json`. It opens a fixed list of addresses in one of Cloudflare's browsers with every lock of our own left open, and says for each whether it was `open` or `shut`. It costs one turn, and the answer is kept for a day or until the rules change. The addresses that lead inside answer only while it runs.

On 2026-12-25 every private address was shut, typed in, behind a redirect and as a WebSocket:

| Address                                      | What Cloudflare did                                    |
| -------------------------------------------- | ------------------------------------------------------ |
| A public address in numbers                  | 403 signed by the guardrails, so they are on           |
| `*.internal`                                 | 403 signed by the guardrails, from our deny list       |
| `127.0.0.1`, `[::1]`, `localhost`            | Its browser refuses them itself                        |
| The metadata address, names that lead inside | 403 without a single header                            |
| The same kind of name, public address        | Tried, then reset because the certificate does not fit |
| WebSockets to private places                 | Closed before an answer                                |
| A name that turns private after our look     | 403 without a single header, for two private addresses |

- A 403 with any header and without the signature counts as `open`. A WebSocket hides who sent its 403: `1.1.1.1` without guardrails answers 301.
- `/check/heavy` asks for 3,000 pictures. The scan ended in 6 seconds as partial at our own limit, so the computing limits hold.
- That the bare 403 comes from Cloudflare's network is our reading. Cloudflare does not document it.
- The name that turns private was a real scan, not part of `POST /api/check`. A name that turned to a second public address was reset instead, so the 403 came from the private address. It turned before the browser's first look. One that turns while the page is already open was not tried.
- A site with a bad certificate ends as `no-answer` here, because Cloudflare resets the connection without a reason.

## Work on it

`pnpm --filter @himay/cloud dev` runs everything on your computer with a Chromium that Cloudflare's tools download. The demo shop needs its names: point `HIMAY_NAMES` at a DNS-over-HTTPS (JSON) server that knows them. `HIMAY_NAMES` is baked in when building, so never set it for a deploy.
