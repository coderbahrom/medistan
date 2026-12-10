# syntax=docker/dockerfile:1

# --- deps: install node_modules once, cached on the lockfile ----------------
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci

# --- build: full source + dev tooling. Also the image used to run migrations.
FROM node:22-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
# NEXT_PUBLIC_* values are inlined by the build, so they arrive as build args.
ARG NEXT_PUBLIC_ACCOUNTS_ENABLED=false
ARG NEXT_PUBLIC_WHATSAPP_NUMBER=821044959591
ENV NEXT_PUBLIC_ACCOUNTS_ENABLED=$NEXT_PUBLIC_ACCOUNTS_ENABLED \
    NEXT_PUBLIC_WHATSAPP_NUMBER=$NEXT_PUBLIC_WHATSAPP_NUMBER
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# --- run: the standalone server only, as an unprivileged user ---------------
FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
# /app/uploads is where licence documents land; the volume mounts over it.
RUN addgroup -S app && adduser -S app -G app \
 && mkdir -p /app/uploads && chown app:app /app/uploads
COPY --from=build --chown=app:app /app/.next/standalone ./
COPY --from=build --chown=app:app /app/.next/static ./.next/static
COPY --from=build --chown=app:app /app/public ./public
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "server.js"]
