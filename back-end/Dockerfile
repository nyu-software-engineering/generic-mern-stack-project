FROM node:lts-slim
WORKDIR /app
COPY package.json ./
COPY back-end/package.json back-end/
RUN npm install -w back-end --omit=dev
COPY shared shared
COPY back-end back-end
WORKDIR /app/back-end
ENV NODE_ENV=production
CMD ["node", "index.js"]
