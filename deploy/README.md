# Deploy configuration

## docker-compose.yml

```yaml
version: "3.9"
services:
  db:
    image: postgres:16-alpine
    container_name: hrsys-db
    environment:
      POSTGRES_USER: ${POSTGRES_USER:-hrsys}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-secret}
      POSTGRES_DB: ${POSTGRES_DB:-hrsys}
    volumes:
      - pgdata:/var/lib/postgresql/data
    ports:
      - "5432:5432"
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U $$POSTGRES_USER"]
      interval: 10s
      timeout: 5s
      retries: 5

  api:
    build:
      context: ./apps/api
      dockerfile: Dockerfile.api
    container_name: hrsys-api
    env_file:
      - .env
    depends_on:
      db:
        condition: service_healthy
    ports:
      - "3000:3000"
    restart: unless-stopped

  caddy:
    image: caddy:2-alpine
    container_name: hrsys-caddy
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./deploy/Caddyfile:/etc/caddy/Caddyfile
    depends_on:
      - api
    restart: unless-stopped

volumes:
  pgdata:
```

## Caddyfile

```caddy
# Redirect all HTTP to HTTPS except the ADMS endpoint which must stay HTTP
:80 {
    @iclock path /iclock/*
    reverse_proxy @iclock api:3000
    # other paths return 404
    respond "Not found" 404
}

:443 {
    reverse_proxy api:3000
    tls internal
}
```

## Dockerfile for API (apps/api/Dockerfile.api)

```Dockerfile
# Build stage
FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json .
RUN npm install -g pnpm && pnpm install --frozen-lockfile
COPY . .
RUN pnpm run build

# Runtime stage
FROM node:22-alpine
WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
EXPOSE 3000
CMD ["node", "dist/index.js"]
```
```
