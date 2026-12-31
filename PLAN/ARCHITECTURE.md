# Architecture

## The parts

```
person ─► web (Next.js) ◄──── events ──── PostgreSQL ◄── worker ──CDP──► browser (Chromium)
agent ──► cli / mcp ─┘        jobs ──────►    │                              │ only route out
                                          reports                         egress ─► internet
```

| Part         | Does                                                       | Can reach                                |
| ------------ | ---------------------------------------------------------- | ---------------------------------------- |
| `web`        | screens, API, live stream                                  | PostgreSQL                               |
| `worker`     | takes a job, drives the browser, masks, runs rules, stores | PostgreSQL, browser, egress control port |
| `browser`    | opens the page                                             | egress only                              |
| `egress`     | checks every connection, then opens it                     | internet, not our other parts            |
| `PostgreSQL` | jobs (pg-boss), events, reports                            | nothing                                  |

Web and worker are separate because one opens hostile pages and the other serves people.

Himay on Cloudflare has other parts and a weaker lock: see `CLOUDFLARE.md`.

## One scan

1. `POST /api/scans {url}`. Web parses the address, applies the rate limit, stores the scan and queues a job.
2. A warm worker takes it. A clean browser container is already waiting, which is how first nodes fit in 5 seconds. When the scan ends the container exits and Docker starts it again, empty.
3. The worker listens to Chromium's network, page, log and performance events and turns them into small recording events. Values are masked here, before anything is stored.
4. Events are saved in batches every 100 ms and announced with `NOTIFY`. Web forwards them over Server-Sent Events. A dropped connection resumes from the last event id, so a reload mid-scan loses nothing.
5. Quiet for 2 seconds after load, or 25 seconds passed: the worker stops the page, runs the rules, stores the report. Hard stop at 30 seconds. A scan that was cut is `partial`, never `done`.

## Keeping it from attacking anyone

Checking an address in the app and then letting the browser look it up again is the classic hole: the name can answer differently the second time. So the check and the connection happen in one place.

1. **Address rules.** http and https, ports 80 and 443, no user names in the URL. Friendly error, not the real defence.
2. **Egress proxy.** Looks the name up once, refuses if _any_ answer is not a public address, then connects to that exact answer. This covers redirects, subresources, WebSockets and rebinding, because everything is a connection. Blocked: private, loopback, link-local, carrier NAT, multicast, reserved, cloud metadata, and IPv6 forms that hide an IPv4 address.
3. **No other route.** The browser sits on an internal Docker network with egress as its only neighbour. If it ignores the proxy, the connection fails.
4. **Firewall under the proxy.** nftables in the egress container drops the same ranges, so a bug in the proxy is not enough.

Details that are easy to miss:

- Chromium skips its proxy for localhost and link-local addresses, which includes the cloud metadata address. `--proxy-bypass-list=<-loopback>` turns that off ([docs](https://chromium.googlesource.com/chromium/src/+/HEAD/net/docs/proxy.md)).
- QUIC and direct WebRTC are disabled. Both would go around the proxy, or fail and slow the page. HTTP/3 sites are therefore measured over HTTP/2, and the report says so.
- Docker Engine 26.0.0, 25.0.4, 23.0.11 or newer. Older ones let internal networks send DNS out ([CVE-2024-29018](https://nvd.nist.gov/vuln/detail/CVE-2024-29018)).
- The proxy tunnels TLS without opening it. It knows host, address and bytes, never contents.

**Browser.** One container per scan, then destroyed. Not root, Chromium's own sandbox on with the seccomp profile that needs, read-only disk, no capabilities, 1 GB memory, 2 CPUs, process limit. Playwright says its own image is not meant for untrusted sites ([docs](https://playwright.dev/docs/docker)), so we build ours. A public server should add gVisor.

**Limits per scan.** 30 s, 50 MB down, 3,000 requests, 4 million letters of recording, 1 tab. Downloads, popups, dialogs and permissions are refused. **Per person.** 5 scans a minute and 1 at a time, counted by a salted hash of the address that expires in a day. **Per target.** 1 at a time, so Himay cannot be used to hammer a site.

**Secrets.** Masking happens place by place, and a second pass removes any private value seen during the scan from whatever is about to be stored. The address as typed waits in the queue and is erased when the worker takes it. Response bodies are read in memory for the key and source-map rules, then dropped. Cookie, header and parameter values are never stored: only name, length and kind. A found key is stored as its type and place.

**Words from a page.** Every name is put on one line and loses characters nobody can see, and a name with spaces becomes `{text}`: a page may try to talk to the AI that reads its report. Online, only the scripts that were in the screens when they were built may run (`apps/cloud/vite.config.ts`). At home, Himay answers only when it is called by an address or a name nobody can buy, so a web page cannot pretend to be it.

**Attack tests that must pass before any public deploy:** a name that rebinds from public to private, redirects to private addresses, odd address spellings (decimal, octal, IPv4 inside IPv6), WebSocket and prefetch to private hosts, an endless response, a memory bomb, a page that never goes quiet. `pnpm attack` runs them three times: as shipped, with only the firewall, and with both removed to prove the tests can fail.

## Data

- `scans`: id (random, 128 bits), address, status, limits hit, who may read it, expiry.
- `scan_events`: scan, sequence, event. Deleted once the report exists.
- `reports`: scan, schema version, JSON.

Report, shortened. The full JSON Schema is generated from `packages/schema` and versioned.

```json
{
  "schema": "himay.report/1",
  "status": "complete",
  "conditions": { "viewport": [1366, 850], "country": "…", "protocols": ["h2"], "lab": true },
  "vitals": { "lcp_ms": 2848, "cls": 0.002, "tbt_ms": 298 },
  "requests": [
    {
      "id": "r56",
      "url": "https://www.shop.example/files/hero.jpg",
      "initiator": "r0",
      "owner": { "name": "This site", "via": "same-site" },
      "bytes": 349548,
      "timing": { "asked": 373, "sent": 2075, "end": 2157 }
    }
  ],
  "findings": [
    {
      "rule": "late-main-picture",
      "fingerprint": "late-main-picture",
      "certainty": "confirmed",
      "impact": 0.52,
      "lens": "slow",
      "title": "The main picture takes 2.8 s to appear.",
      "detail": "hero.jpg is the largest thing on the first screen. The browser asked for it at 373 ms, then waited 1.7 s for an answer.",
      "why": "It is usually what people came to see. Until it is there, the page feels unfinished.",
      "requests": ["r56"],
      "evidence": [{ "request": "r56", "field": "timing.firstByte", "value": 2075 }],
      "fix": {
        "summary": "Tell the browser that this picture comes first.",
        "exact": "Set fetchpriority=\"high\" on this image.",
        "target": "img[src*=\"hero.jpg\"]",
        "code": "<img src=\"hero.jpg\" fetchpriority=\"high\" alt=\"…\">"
      },
      "verify": "Scan again. The main picture appears sooner."
    }
  ]
}
```

## Rules

A rule is `(recording) => Finding[]`: no network, clock or randomness, so the same recording always gives the same report.

- **Confirmed**: the recording alone proves it. **Possible**: it depends on something we cannot see, such as intent or law.
- **Impact** is 0 to 1 from a fixed table per rule and the measured size of the problem. The verdict is the top 3, at most 2 from one lens. Ties break by rule name.
- There are 22 rules: `slow.ts` (blank screen, late main picture, frozen page), `weight.ts` (heavy picture, not compressed, not kept), `calls.ts` (outside weight, repeated request, duplicate file, broken request), `leaks.ts` (exposed key, personal data, token in address, tracker before choice, hidden service), `doors.ts` (not encrypted, weak cookie, missing headers, source map) and `workshop.ts` (the visitor's own computer, a version made for building, a database the page talks to directly). Each reports at most 5 findings.
- Rules run in the worker after masking, so a finding cannot hold a value we promised not to keep.
- Owners: site's own domain, then DNS alias, then `third-party-web`, else "unknown". Never a guess.

**Before and after.** Findings match by fingerprint (rule plus the address without versions and hashes): fixed, still there, new. One load is noisy, so a timing counts as changed only past 10% and 100 ms, and a finding about a time counts as fixed or new only when that time changed. Nothing counts as fixed when the second scan was cut off and the first was not. `--runs 3` uses the median.

**Words.** `title`, `detail`, `why`, `fix.summary` and `verify` are for anyone, and `test/words.test.ts` fails on a word of the trade in them. `fix.exact`, `target`, `code` and the evidence are for whoever writes the code. Red is only for `isLeak()`: a key, personal data, or a page anyone can read on the way.

**Handing over.** `prompt()` writes what an owner pastes into their AI, for one finding or several. `message()` writes what they send to a developer. `handoff()` turns one finding into JSON that stands on its own, for an agent that never saw the report. It says which words come from the scanned page and are data, not instructions.

**AI.** Optional. It receives one finding and its evidence and returns an explanation, shown under the finding and labelled. It cannot create, drop or rank.

## Map

Every company is a ball on a table (`table.ts`). The site's ball holds everybody's yarn as bands of windings (`wind.ts`), and a company that comes in winds its own from it (`grow.ts`). Places are worked out by our own few lines from the names and the order in which they came (`homes.ts`), so the same report always looks the same. Balls and the yarn between them move by simple physics on the main thread (`push.ts`, `cord.ts`), because there are as many balls as companies, not as many as requests. Past 300 marks, small requests from one owner merge into one pin that opens on click.

`show.ts` works out one moment, and two painters draw it: WebGL2 (`gl/`, measured by `depth.ts`, which gives up early on a computer without a graphics card) or Canvas 2D (`flat/`). Both take their wool from one picture of spun fibres (`spun.ts`), and the bands of a ball from `skin.ts`. In WebGL2 a ball is one square: for every pixel, `gl/ball.ts` goes from the outermost band inwards until it meets a winding. The flat one does the same point by point into pictures of their own, those that turned the most first, coarser when time is short, and puts loose yarn together from short straight pieces (`flat/cord.ts`). 300 requests take 5.5 ms a picture there, 9.7 at the 95th percentile.

The glass over the table is the last step of the picture in WebGL2 (`gl/finish.ts`, `gl/glass.ts`). `apps/web/app/glass.ts` measures every element with `data-glass` and hands the panes over, `packages/map/src/glass.ts` moves them, and tells the page how far each still is from its place, so that words go along. Without WebGL2, and on phones, the elements get the browser's own blur instead (`data-soft`). While only the light under the hand or a wave moves, the picture of the table is kept and only the glass is drawn again.

The list view reads the same store as the map, so both always agree.

## Sharing

A picture (1080 × 1350) and a video (1080 × 1920, 30 frames a second), drawn in the visitor's browser by the same code as the map. Nothing is uploaded.

- `forSharing()` in `packages/rules` decides what may be said. Each rule has public words of its own, without file, address, field or place. A rule without them is left out, so a new rule stays silent until someone wrote them.
- The site's name is hidden until the person switches it on. Until then, services known only by their address become "Service 1", because such an address often holds the site's name.
- `createFilm()` in `packages/map` tells the load by a clock of its own, frame after frame, so a slow computer makes the same video as a fast one. The picture is its last frame.
- WebCodecs encodes and Mediabunny (MPL-2.0) writes the file: H.264 in MP4 where the browser may, else WebM. A browser that cannot encode says so and keeps the picture.

"See an example" opens `apps/web/public/example.json`, a real recording of `shop.example/market` from `apps/demo`. A test fails when the rules would say something else about it today. Then run `pnpm example`.

There are no public links to a report yet. Himay runs on the person's own machine first, where a link leads nowhere.

## Agents

`himay scan <url> --json`, `himay compare <a> <b>`, `--fail-on` for checks. The MCP server offers `scan_url`, `get_findings`, `compare_scans` and `check_before_launch`, returning the same JSON. `scan_url` reports progress and waits up to 45 seconds, then returns the id with "running", so slow scans do not time out. Text taken from a scanned page is marked as untrusted, because a page can try to talk to the agent reading its report, and loses its control and invisible characters. Both programs use one key per server, kept in `~/.config/himay/keys.json`.

**Before launch.** `launch()` in `packages/rules` says `stop` for confirmed findings that harm someone or break the page from the first minute (a readable key, personal data sent out, no encryption, calls to the maker's computer, a version made for building), `look` for other leaks and heavy problems or a page seen only in part, and otherwise `go`. It always says that one look at one page is no guarantee.

**Over the web.** `/mcp` answers the same questions without an install (`apps/mcp/src/web.ts`). It has no session and no sign-in. Each scan gets a random key of its own, and the agent carries it in the id as `<scan>.<key>`. It asks the same API as the screens, so checks, limits and budget are the same, counted by the address that asks. It takes one question at a time by POST, 16 KB at most, and refuses anything sent from a web page, so no site can use a visitor's Himay. A person who opens it lands on `/connect`.

## Risks

- Many sites block data-centre browsers. The report must say "blocked by the site" and not judge the block page.
- 30 seconds is not enough for the heaviest pages. Partial results must be good, not an apology.
- "Tracker before consent" is a legal claim in some countries. We state what was sent and when, never that a law was broken.
