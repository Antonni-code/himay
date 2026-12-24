# himay

Paste a URL. See what your site is really doing.

Himay opens a page once in a real browser and only watches: what loads, what it calls, what it sends and to whom. It never signs in, clicks or submits anything.

**Early.** The safe scanner, its JSON report, the live map, plain-language findings with fixes, and sharing work. The command line tool and the MCP server come next.

## Run it

Needs Docker Engine 26 or newer (or 25.0.4, 23.0.11) with Compose.

```
docker compose up
```

Open http://localhost:3000. No account, no paid service, no AI key.

To try it on our own demo shop, which has problems planted on purpose, run `pnpm demo` and scan `http://shop.himay.test/`.

```
pnpm scan http://shop.himay.test/ > report.json
```

The report follows [report.schema.json](packages/schema/report.schema.json).

The result starts with the three findings that matter most. Each one shows its evidence on the map and a fix, and "Copy fix for an agent" gives a coding agent everything it needs. Scan again to see what is fixed.

"Share" makes a picture or a short video of the result on your own device. It leaves out file names, addresses and private values, and hides the site's name unless you switch it on.

## Is it safe to run?

A scanner opens strangers' pages, so it is built to be attacked. The browser runs in a locked container that is thrown away after every scan. Its only way out is a proxy that refuses private addresses at the moment of connecting, and a firewall under the proxy refuses them again. `pnpm attack` proves it with each lock removed in turn. Values that look private are masked before anything is stored: the report says "an email address was sent here", never which one.

By default Himay listens on your own machine only. Before you put it on a public server, set `POSTGRES_PASSWORD`, set `TRUST_PROXY=1` behind your own reverse proxy, and add [gVisor](https://gvisor.dev). Some Linux systems forbid the sandbox Chromium builds for itself; scans then fail instead of running without it.

## Work on it

`pnpm check` for lint, types and tests. `pnpm stack`, then `pnpm e2e`, `pnpm attack` and `pnpm bench`. Start with [AGENTS.md](AGENTS.md).

MIT. The fonts are Instrument Sans and JetBrains Mono (OFL-1.1). `docker/seccomp.json` is Docker's default profile (Apache-2.0) with four calls added.
