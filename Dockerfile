FROM node:22-slim

WORKDIR /app

# Install workspace dependencies
COPY package.json package-lock.json ./
COPY server/package.json ./server/
COPY client/package.json ./client/
RUN npm ci

# Copy source and build server + client
COPY server ./server
COPY client ./client
RUN npm run build

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3001
ENV DAYFRAME_DB_PATH=/app/data/dayframe.db

EXPOSE 3001

CMD ["node", "server/dist/index.js"]
