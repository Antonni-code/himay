# himay

Paste a URL. See what your site is really doing.

![A demo shop is scanned: one ball of yarn comes apart into a ball for every outside service, red yarn marks what leaks, and the fix for an exposed key is copied for an AI](docs/himay.webp)

**[Try it](https://himay.wbgkf9bxkm.workers.dev)**, or [see an example](https://himay.wbgkf9bxkm.workers.dev/?s=example) first. New versions are under [Releases](https://github.com/Antonni-code/himay/releases).

Himay opens a page once in a real browser and only watches: what loads, what it calls, what it sends and to whom. It never signs in, clicks or submits anything.

The page starts as one ball of yarn. While Himay takes it apart, every outside service gets a ball of its own, and red yarn marks what carries something out. Hover, press and throw them, or switch to the list.

## What you get

- **The three findings that matter most**, out of 22 checks for leaks, speed and settings. Each one shows its evidence on the map, why it matters and what to do.
- **A fix you can hand over** three ways: a prompt for the AI you build with, a message for your developer, or the exact change for yourself. Scan again to see what is fixed.
- **A picture or a short video to share**, made on your own device. It leaves out file names, addresses and private values, and hides the site's name unless you switch it on.

Scan only sites that are yours or that you may scan. A result is one visit in a lab, not a guarantee. Both are explained in the [disclaimer](DISCLAIMER.md).

## Run it

Needs Docker Engine 26 or newer (or 25.0.4, 23.0.11) with Compose.

```
docker compose up
```

Open http://localhost:3000. No account, no paid service, no AI key.

To scan our own demo shops, which have problems planted on purpose, run `pnpm demo` and scan `http://shop.himay.test/` or `http://shop.example/market`, the one in the picture above.

It also runs on Cloudflare's free plan, for about 20 full scans a day and with a weaker lock on private addresses. See [PLAN/CLOUDFLARE.md](PLAN/CLOUDFLARE.md).

## In a terminal or a build

Needs Node 22.18 or newer and `pnpm install`, with Himay running.

```
pnpm -s himay scan https://shop.example
pnpm -s himay scan https://shop.example --json > before.json
pnpm -s himay compare before.json after.json --fail-on confirmed
```

`--fail-on leaks`, `confirmed` or `any` ends with exit code 1 when there is such a finding, so a build can stop. With `compare`, only new findings count. Exit code 2 means the page could not be scanned. The report follows [report.schema.json](packages/schema/report.schema.json).

## With the AI you build with

Connect it once. In Claude Code:

```
claude mcp add --transport http himay https://himay.wbgkf9bxkm.workers.dev/mcp
```

[Lines for the Claude app, Cursor, VS Code and Codex](https://himay.wbgkf9bxkm.workers.dev/connect). Then ask: "Is my site ready?"

- `check_before_launch` answers `stop`, `look` or `go`, why, and what to fix first.
- `scan_url` opens the page and returns the three worst findings, each with evidence, the place to change and a fix.
- `get_findings` returns all of them, or only one kind.
- `compare_scans` shows what a change fixed, broke or left.

To make it a habit, put this into your `AGENTS.md` or `CLAUDE.md`: "Before you tell me that a site is finished or safe, call check_before_launch from Himay with its public address."

The online Himay shares a small free budget among everyone. Your own has none: replace the address with `http://localhost:3000/mcp`, or start `node apps/mcp/src/main.ts`, which reads `HIMAY_URL`.

Findings come from tested rules, never from an AI. Text from the scanned page is marked as data, because a page can try to talk to the agent that reads about it. Himay refuses private addresses, so it cannot scan `localhost`: put the change on a public preview address first.

## Is it safe to run?

A scanner opens strangers' pages, so it is built to be attacked. The browser runs in a locked container that is thrown away after every scan. Its only way out is a proxy that refuses private addresses at the moment of connecting, and a firewall under the proxy refuses them again. `pnpm attack` proves it with each lock removed in turn. Values that look private are masked before anything is stored: the report says "an email address was sent here", never which one.

By default Himay listens on your own machine only. Before you put it on a public server, set `POSTGRES_PASSWORD`, set `TRUST_PROXY=1` behind your own reverse proxy, and add [gVisor](https://gvisor.dev). Some Linux systems forbid the sandbox Chromium builds for itself; scans then fail instead of running without it.

Found a hole? Tell us in private: [SECURITY.md](SECURITY.md).

## Work on it

`pnpm check` for lint, types and tests. `pnpm stack`, then `pnpm e2e`, `pnpm attack` and `pnpm bench`. Start with [AGENTS.md](AGENTS.md).

Ideas and mistakes go into [issues](https://github.com/Antonni-code/himay/issues). Everyone may suggest a change, only the owner merges one: [CONTRIBUTING.md](CONTRIBUTING.md).

## License and disclaimer

[MIT](LICENSE): use it, change it, share it, at your own risk and without a warranty. What that means for scans and for the online Himay is in the [disclaimer](DISCLAIMER.md).

The fonts are Mona Sans and JetBrains Mono (OFL-1.1). `docker/seccomp.json` is Docker's default profile (Apache-2.0) with four calls added.
