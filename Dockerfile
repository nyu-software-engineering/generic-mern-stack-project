FROM node:22.22.3-bookworm-slim@sha256:e21fc383b50d5347dc7a9f1cae45b8f4e2f0d39f7ade28e4eef7d2934522b752 AS base

FROM base AS frontend
WORKDIR /app/front-end
COPY front-end/package.json front-end/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY front-end/index.html front-end/vite.config.js ./
COPY front-end/src/ ./src/
COPY front-end/public/ ./public/
RUN npm run build

FROM base AS runtime
ENV NODE_ENV=production
WORKDIR /app/back-end
COPY back-end/package.json back-end/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY back-end/src/ ./src/
COPY back-end/public/ ./public/
COPY --from=frontend /app/front-end/dist/ /app/front-end/dist/

EXPOSE 5000
USER node
CMD ["node", "src/server.js"]
