# ---- Build stage: install everything and compile TypeScript ----
FROM node:26-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

COPY . .
# Generates the Prisma client, then compiles to dist/
RUN npm run build


# ---- Runtime stage: only what production needs ----
FROM node:26-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
# Needed to run `npx prisma migrate deploy` from this image
COPY prisma ./prisma
COPY prisma.config.ts ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
# openssl is needed by Prisma's migration engine. `prisma version` downloads that
# engine now, while we can still write to node_modules (the app runs as `node`).
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/* \
  && npx prisma version

COPY --from=build /app/dist ./dist

USER node
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://localhost:' + (process.env.PORT || 4000) + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

# Apply pending database migrations, then start the app.
# `exec` makes node the main process, so it receives Render's shutdown signal.
CMD ["sh", "-c", "npx prisma migrate deploy && exec node dist/src/main"]
