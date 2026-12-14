FROM node:22-trixie-slim
RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg postgresql-client-17 ca-certificates \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci && npm cache clean --force
COPY . .
RUN npm run build
ENV NODE_ENV=production
CMD ["npm", "start"]
