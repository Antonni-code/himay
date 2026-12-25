# Security

## Found a hole? Tell us in private

Please don't open a public issue. Use **[Report a vulnerability](https://github.com/Antonni-code/himay/security/advisories/new)**: only the owner of this repository can read it.

Helpful to know: what you did, what happened, what you expected, and whether it was the online Himay or your own. Leave out other people's data.

One person looks after Himay in their free time. There is no fixed answer time and no reward. If you want to be named in the release notes, say so.

## What counts

Most of all:

- a scan that reaches a private address, the database or another scan
- a page that breaks out of the browser that opens it
- a private value that ends up in a report, a log or a shared picture
- reading a report without its key
- a scanned page that runs code in Himay's own screens, or gives orders to the AI that reads its report

Not a hole: findings about a site you scanned, or the day's free scans being used up.

## Testing

Test against your own copy: `pnpm stack`, then `pnpm attack`. On the online Himay, don't overload it, don't touch scans that are not yours, and stop at the first proof.

## Which version is supported

The latest release and `main`. Fixes are not carried back to older releases.

How Himay protects itself is in [ARCHITECTURE.md](PLAN/ARCHITECTURE.md). What the Cloudflare version cannot promise is in [CLOUDFLARE.md](PLAN/CLOUDFLARE.md).
