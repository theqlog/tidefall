FROM node:24-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY public ./public
COPY server.js stats.mjs ./
ENV HOST=0.0.0.0 PORT=3007
USER node
EXPOSE 3007
CMD ["node","server.js"]
