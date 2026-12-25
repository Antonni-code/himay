# One file, one target per part. Node runs the TypeScript as it is, so only the web app has a build step.
ARG NODE=node:24-bookworm-slim

FROM ${NODE} AS base
WORKDIR /himay
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm install -g pnpm@12.30.1
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/egress/package.json apps/egress/
COPY apps/mcp/package.json apps/mcp/
COPY apps/worker/package.json apps/worker/
COPY apps/web/package.json apps/web/
COPY packages/address/package.json packages/address/
COPY packages/client/package.json packages/client/
COPY packages/map/package.json packages/map/
COPY packages/rules/package.json packages/rules/
COPY packages/schema/package.json packages/schema/
COPY packages/store/package.json packages/store/

FROM base AS egress
RUN apt-get update && apt-get install -y --no-install-recommends nftables && rm -rf /var/lib/apt/lists/*
RUN pnpm install --frozen-lockfile --prod --filter @himay/egress...
COPY packages/address packages/address
COPY docker/egress.nft docker/egress.sh docker/
COPY apps/egress/src apps/egress/src
CMD ["docker/egress.sh"]

FROM base AS worker
RUN pnpm install --frozen-lockfile --prod --filter @himay/worker...
COPY packages packages
COPY apps/worker/src apps/worker/src
USER node
CMD ["node", "apps/worker/src/main.ts"]

FROM base AS web
RUN pnpm install --frozen-lockfile --filter @himay/web...
COPY tsconfig.json ./
COPY packages packages
COPY apps/mcp/src apps/mcp/src
COPY apps/web apps/web
RUN pnpm --filter @himay/web build
USER node
ENV NODE_ENV=production
CMD ["node", "apps/web/server.ts"]

# Our own image: Playwright's is not meant for untrusted sites. No package managers for Node and no Himay code but the launcher.
FROM ${NODE} AS browser
ENV PLAYWRIGHT_BROWSERS_PATH=/opt/chromium
RUN npx --yes playwright-core@1.66.1 install --with-deps --only-shell chromium \
  && ln -s "$(find /opt/chromium -type f -name chrome-headless-shell -o -type f -name headless_shell | head -1)" /opt/chrome \
  && apt-get install -y --no-install-recommends fonts-liberation fonts-noto-color-emoji \
  && rm -rf /var/lib/apt/lists/* /root/.npm /usr/local/lib/node_modules /opt/yarn*
COPY apps/browser/src/launcher.ts /launcher.ts
USER node
CMD ["node", "/launcher.ts"]

FROM ${NODE} AS demo
WORKDIR /himay
COPY apps/demo/src apps/demo/src
CMD ["node", "apps/demo/src/main.ts"]
