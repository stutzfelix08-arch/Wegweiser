# syntax=docker/dockerfile:1

# --- Build-Stufe: TypeScript kompilieren ---
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
COPY scripts ./scripts
RUN npm run build

# --- Laufzeit-Stufe: nur Produktionsabhängigkeiten ---
FROM node:24-slim
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
USER node
# Cloud Run setzt PORT (Standard 8080)
EXPOSE 8080
CMD ["node", "dist/src/index.js"]
