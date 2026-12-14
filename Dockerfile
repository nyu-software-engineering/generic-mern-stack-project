FROM node:24-slim AS front-end
WORKDIR /app/front-end
COPY front-end/package.json ./
RUN npm install
COPY front-end/ ./
RUN npm run build

FROM node:24-slim
ENV NODE_ENV=production
WORKDIR /app/back-end
COPY back-end/package.json ./
RUN npm install --omit=dev
COPY back-end/ ./
COPY --from=front-end /app/front-end/dist /app/front-end/dist
USER node
EXPOSE 3000
CMD ["node", "server.js"]
