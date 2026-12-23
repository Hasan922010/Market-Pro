FROM node:22-slim

WORKDIR /app

RUN npm install -g pnpm@12.28.0

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc tsconfig.json tsconfig.base.json ./
COPY artifacts/api-server/package.json artifacts/api-server/
COPY artifacts/marketpro-pos/package.json artifacts/marketpro-pos/
COPY artifacts/mockup-sandbox/package.json artifacts/mockup-sandbox/
COPY lib/api-client-react/package.json lib/api-client-react/
COPY lib/api-spec/package.json lib/api-spec/
COPY lib/api-zod/package.json lib/api-zod/
COPY lib/db/package.json lib/db/
COPY scripts/package.json scripts/

RUN pnpm install --frozen-lockfile

COPY artifacts/api-server artifacts/api-server
COPY artifacts/marketpro-pos artifacts/marketpro-pos
COPY lib lib
COPY scripts scripts

RUN pnpm --filter @workspace/api-server run build \
 && pnpm --filter @workspace/marketpro-pos run build \
 && pnpm store prune

ENV NODE_ENV=production
ENV PORT=3001
ENV STATIC_DIR=/app/artifacts/marketpro-pos/dist/public

EXPOSE 3001

CMD ["node", "--enable-source-maps", "artifacts/api-server/dist/index.mjs"]
