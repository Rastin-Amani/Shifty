# syntax=docker/dockerfile:1

# --- Stage 1: dependencies ----------------------------------------------------
FROM node:24-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# --- Stage 2: build -----------------------------------------------------------
FROM node:24-bookworm-slim AS builder
WORKDIR /app

# The cached screens prerender against PocketBase during `next build`, so a
# Dokploy deploy should also set these under "Build Time Arguments". Without
# them the image still builds; the first revalidation fills the data in.
ARG POCKETBASE_URL
ARG POCKETBASE_IDENTITY
ARG POCKETBASE_PASSWORD
ARG APP_VERSION=0.4.0
ARG ENV=production
ENV POCKETBASE_URL=$POCKETBASE_URL \
    POCKETBASE_IDENTITY=$POCKETBASE_IDENTITY \
    POCKETBASE_PASSWORD=$POCKETBASE_PASSWORD \
    APP_VERSION=$APP_VERSION \
    ENV=$ENV \
    NEXT_TELEMETRY_DISABLED=1

COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# --- Stage 3: runtime ---------------------------------------------------------
FROM node:24-bookworm-slim AS runner
WORKDIR /app

# Production defaults. Dokploy passes its Environment variables at runtime and
# can override any of these.
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    NEXT_TELEMETRY_DISABLED=1

RUN groupadd --system --gid 1001 nodejs \
    && useradd --system --uid 1001 --gid nodejs nextjs

# `output: "standalone"` ships the server and only the modules it uses.
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# Revalidated pages are written here, so the non-root user needs it writable.
RUN mkdir -p .next/cache && chown -R nextjs:nodejs .next

USER nextjs
EXPOSE 3000

# `/health` does not touch PocketBase, so an upstream outage never marks the
# container unhealthy.
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
