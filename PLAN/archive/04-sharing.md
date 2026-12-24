# 04 Sharing

## Goal

A result becomes a 4:5 picture or a 9:16 replay video that anyone understands, made in the visitor's own browser, with nothing in it that could hurt the site or its visitors.

## Done criteria

- The picture is 1080 × 1350 and the video 1080 × 1920, both drawn by the same code as the map.
- No path, parameter, file name, key place or address of an unknown service in either. A test runs every rule's finding through it and looks for them.
- The site's name is hidden until the person switches it on. When a secret is exposed, the screen says to fix it first.
- Nothing is uploaded. The file is made on the device and saved or handed to the system's share sheet.
- A browser that cannot encode video says so and still makes the picture.
- Works with keyboard, on a phone, in both themes, and with reduced motion.

## Out of scope

Public links to a report: Himay runs on the person's own machine first, where a link leads nowhere. CLI and MCP.

## Files to read first / off-limits

`packages/map/src/{draw,scene,labels}.ts`, `packages/rules/src/index.ts`, `apps/web/app/scanner.tsx`. Off-limits: `apps/egress`, `apps/worker`.

## Steps

- [x] 1. `forSharing()`: what may be said. Verify: `pnpm check`
- [x] 2. The film: ball, clock, threads, findings, as a pure drawing over time. Verify: `pnpm check`
- [x] 3. Share sheet with preview, picture and video. Verify: `pnpm e2e`
- [x] 4. Real pages, critique. Verify: everything once

## Decisions

- Shared sentences are written anew per rule, not cut from the finding, so a new rule is silent until someone wrote what it may say in public.
- Mediabunny 1.66.8 writes the video file: MPL-2.0, fine beside MIT, loaded only when someone makes a video. Browsers can encode frames but cannot write MP4.
- No drawing on the server when a browser cannot encode video. It would need a second renderer for few people.
