FROM node:20.11.1-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG VITE_API_BASE_URL
ARG VITE_WS_BASE_URL
RUN test -n "$VITE_API_BASE_URL" && test -n "$VITE_WS_BASE_URL" && npm run build

FROM caddy:2-alpine
COPY --from=build /app/dist /srv
# The backend deploy/compose.production.yml mounts the reviewed Caddyfile.
