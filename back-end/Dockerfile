FROM node:24-alpine

WORKDIR /app

# install dependencies first so they are cached between builds when only the code changes
COPY package*.json ./
RUN npm install --omit=dev

COPY . .

EXPOSE 3000
CMD ["node", "server.js"]
