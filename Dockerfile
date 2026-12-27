# syntax=docker/dockerfile:1

FROM node:24-alpine AS build

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund

COPY .openai ./.openai
COPY app ./app
COPY build ./build
COPY db ./db
COPY public ./public
COPY scripts ./scripts
COPY worker ./worker
COPY eslint.config.mjs next.config.ts postcss.config.mjs tsconfig.json vite.config.ts ./
RUN npm run build

FROM node:24-alpine AS runtime

ARG GIT_SHA=development
ARG APP_VERSION=development

ENV NODE_ENV=production
ENV PORT=3000
ENV UPTCG_DB_PATH=/data/uptcg.sqlite
ENV UPTCG_CARD_DATA_DIR=/data/card-data
ENV UPTCG_CARD_ASSET_DIR=/data/card-assets
ENV UPTCG_GIT_SHA=${GIT_SHA}
ENV UPTCG_VERSION=${APP_VERSION}
WORKDIR /app

LABEL org.opencontainers.image.source="https://github.com/jibril2333/uptcg-app"
LABEL org.opencontainers.image.revision=${GIT_SHA}
LABEL org.opencontainers.image.version=${APP_VERSION}
# Read by a Homepage dashboard. The address differs between installations, so
# homepage.href belongs on the container.
LABEL homepage.group="本地服务" \
      homepage.name="UA Deck Builder" \
      homepage.icon="https://cdn.jsdelivr.net/gh/jibril2333/uptcg-app@main/public/icon.svg"

COPY --from=build --chown=node:node /app/dist ./dist
# Reduces images from the official site; everything else is bundled in dist.
COPY --from=build --chown=node:node /app/node_modules/sharp ./node_modules/sharp
COPY --from=build --chown=node:node /app/node_modules/@img ./node_modules/@img
COPY --from=build --chown=node:node /app/node_modules/detect-libc ./node_modules/detect-libc
# The names of the site and of the works, for the notifications.
COPY --chown=node:node app/series-data.ts ./app/series-data.ts
COPY --chown=node:node app/site.ts ./app/site.ts
COPY --chown=node:node scripts/action-points.mjs ./scripts/action-points.mjs
COPY --chown=node:node scripts/card-list.mjs ./scripts/card-list.mjs
COPY --chown=node:node scripts/thumbnail.mjs ./scripts/thumbnail.mjs
COPY --chown=node:node scripts/card-update-manager.mjs ./scripts/card-update-manager.mjs
COPY --chown=node:node scripts/ntfy-manager.mjs ./scripts/ntfy-manager.mjs
COPY --chown=node:node scripts/serve-local.mjs ./scripts/serve-local.mjs
COPY --chown=node:node scripts/start-container.mjs ./scripts/start-container.mjs
COPY --chown=node:node scripts/sync-ua-cards.mjs ./scripts/sync-ua-cards.mjs

RUN mkdir -p /data && chown node:node /data

USER node
VOLUME ["/data"]

EXPOSE 3000
# The first start downloads the whole official card list before it listens.
HEALTHCHECK --interval=30s --timeout=5s --start-period=30m --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "scripts/start-container.mjs"]
