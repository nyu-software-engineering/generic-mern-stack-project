FROM node:lts-slim AS build
WORKDIR /app
COPY package.json ./
COPY front-end/package.json front-end/
RUN npm install -w front-end
COPY shared shared
COPY front-end front-end
ARG VITE_GOOGLE_CLIENT_ID
ENV VITE_GOOGLE_CLIENT_ID=$VITE_GOOGLE_CLIENT_ID
RUN npm run build -w front-end

FROM caddy:2-alpine
COPY front-end/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/front-end/dist /srv
