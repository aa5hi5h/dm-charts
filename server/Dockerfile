FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY src ./src
ENV NODE_ENV=production PORT=8787
EXPOSE 8787
HEALTHCHECK --interval=15s --timeout=3s CMD wget -qO- http://localhost:8787/health || exit 1
CMD ["node", "src/index.mjs"]
