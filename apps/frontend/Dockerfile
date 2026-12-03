FROM docker.io/library/node:26.13.1-trixie-slim@sha256:abe7e5a82b61a8ef67b315b85497c9e65173387ccf2f4a029248184b8e020be5 AS dev
WORKDIR /app
RUN npm install --global pnpm@11.1.3
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/frontend/package.json apps/frontend/package.json
RUN --mount=type=cache,target=/pnpm-store pnpm install --frozen-lockfile --store-dir /pnpm-store
COPY apps/frontend apps/frontend
COPY docs/progress/p06-fe-01/frontend-asset-manifest.json docs/progress/p06-fe-01/frontend-asset-manifest.json
CMD ["pnpm", "--filter", "@verix/frontend", "exec", "vite", "--host", "0.0.0.0", "--strictPort"]

FROM dev AS build
RUN pnpm --filter @verix/frontend build

FROM docker.io/library/nginx:stable-alpine@sha256:8eb04fe3b385090e9aa02961f77398ad09b6bf33ab07f6669a5bb7acce22c0d3 AS gateway

RUN apk add --no-cache 'libxml2=2.13.9-r5' \
    && sed -i 's|^pid .*;|pid /tmp/nginx.pid;|' /etc/nginx/nginx.conf \
    && chown -R 101:101 /var/cache/nginx
COPY infra/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/frontend/dist /usr/share/nginx/html
USER 101:101
