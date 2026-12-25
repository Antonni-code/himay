# Himay on Cloudflare

A second way to run Himay, on Cloudflare's free plan and its own browser, Browser Run (owner, 2026-12-24). Docker stays the first way and the one with the stronger lock. Both use the same screens, recorder, masking and rules.

```
person ─► screens (files)
      └─► Worker /api ─► Door (one for all): turns, day's budget
                    └──► Scan (one per scan): drives the browser, masks, runs rules, stores, streams
                              └──CDP──► Browser Run ─► internet
```

## Put it online

1. In the Cloudflare dashboard: **Workers & Pages**, **Create application**, **GitHub**, pick `himay`.
2. Name `himay` · root directory `apps/cloud` · build command `pnpm run build` · deploy command `npx cf deploy --prebuilt`. Switch off builds for other branches.
3. **Save and Deploy**. From then on every merge to `main` goes online.

Or from a computer: `npx cf auth login`, then `pnpm --filter @himay/cloud run deploy`.

Then, before telling anyone the address, do the checks under "Not proven until it is online".

## What the free plan gives

| Limit                                             | What it means here                                                                                     |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| 10 browser minutes a day                          | About 17 long scans or 60 short ones, for everyone together. Then "used up" until midnight UTC         |
| One new browser every 20 seconds, three at a time | `Door` starts scans 21 seconds apart. Nobody waits longer than 65 seconds, they are asked to come back |
| 50 calls to the outside per scan                  | At most 42 name lookups. On a page with more hosts, some have no alias and no private-address label    |
| 10 ms of computing per request                    | The Worker only checks and forwards. `Scan` does the work, with 30 seconds of its own                  |

One person may scan five times a minute and one at a time, but can still use up the whole day. Reports are kept for 30 days.

Browser Run always says that it is a bot, so more sites turn it away than turn away Himay on your own computer.

Its browser opens https pages only (seen on 2026-12-25, Cloudflare does not document it). A site that has no https, or sends the visitor back to http, ends as `http-only`. Himay on your own computer does scan it. Chromium's policy `HttpsOnlyMode: force_enabled` gives the same behaviour locally.

## Who refuses private addresses

There is no `apps/egress` here. Three things take its place, weakest last:

1. **Cloudflare's guardrails**, outside the browser. Only names that end with a letter are allowed, which leaves out every address in numbers, and `localhost`, `*.local`, `*.internal`, `*.lan` and `*.home.arpa` are denied. The allow-list also turns off WebRTC around Cloudflare's proxy.
2. **A stop inside the browser** (`LOOK_AT`, `mayOpen`), on every request and redirect, for the same addresses.
3. **A look at the name** (`leadsOut`) before any whole page opens, also after a redirect or in a frame.

What this cannot do, and Docker can:

- Pin the checked address. The browser looks the name up again by itself, so a name that changes its answer in between passes 3.
- Stop a picture, script or call to an ordinary name that leads to a private address. It is noticed and its answer is left out of the report, but it was sent. Whether it arrives is up to Cloudflare's network.
- Stop a WebSocket in the browser. Only 1 covers it.

So on Cloudflare the rule "refused at the network level" is Cloudflare's promise and not our proof. Nothing of ours can be reached that way: the browser runs at Cloudflare, next to no server of the owner.

## Not proven until it is online

The local simulator has no guardrails, so these need the real thing, once after the first deploy and again after changes to `limits.ts` or `tab.ts`:

- A scan works at all. If Cloudflare does not accept the guardrails, no browser starts and every scan fails.
- `/attack/private` and `/attack/redirect` on a public copy of `apps/demo`: nothing private answers, WebSockets included.
- A name of ours that leads to `127.0.0.1`, and one that leads to `169.254.169.254`, as a page and as a picture.
- The computing limits hold on a page with 3,000 requests.

`POST /api/check` with `content-type: application/json` answers the middle two. It opens a fixed list of addresses in one of Cloudflare's browsers with every lock of our own left open, redirects from our own address included, and says for each whether it was `open` or `shut`. A 403 only counts as shut when Cloudflare's guardrails signed it (`cf-mitigated: guardrails`) or when it has no header at all, which is how Cloudflare's network refuses a name that leads inside. `https://1.1.1.1.nip.io/` is the control for that: the same kind of name, a public address, and it must be `open`. A WebSocket does not show who sent the 403, so read those lines yourself: `1.1.1.1` without guardrails answers 301. It costs one turn, and the answer is kept for an hour or until the rules change. On the local simulator several are `open`, which shows that the check can fail.

For the last one, scan `/check/heavy` on the live address: 3,000 pictures.

## Work on it

`pnpm --filter @himay/cloud dev` runs everything on your computer with a Chromium that Cloudflare's tools download. The demo shop needs its names: point `HIMAY_NAMES` at a DNS-over-HTTPS (JSON) server that knows them. `HIMAY_NAMES` is baked in when building, so never set it for a deploy.
