# syntax=docker/dockerfile:1
# Wird von Cloud Build (Continuous Deployment) bei jedem Push auf main gebaut.

# --- Build-Stufe: prüfen, testen, kompilieren ---
# Schlagen Typprüfung oder Tests fehl, bricht der Build ab und es wird NICHT deployt.
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json tsconfig.test.json ./
COPY src ./src
COPY scripts ./scripts
COPY test ./test
RUN npm run typecheck && npm test && npm run build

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
