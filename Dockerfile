FROM node:22-alpine

ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
COPY client/package.json ./client/package.json
COPY server/package.json ./server/package.json
RUN npm ci --omit=dev && npm cache clean --force

COPY server/src ./server/src
COPY shared ./shared

USER node
EXPOSE 5000
CMD ["node", "server/src/server.js"]
