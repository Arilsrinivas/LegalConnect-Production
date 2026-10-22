# ============================================================================
# LEGALCONNECT PRODUCTION DOCKERFILE
# Multi-stage secure build for Node.js 22 LTS (Alpine)
# ============================================================================

FROM node:22-alpine AS builder

WORKDIR /app

# Install native compilation dependencies if needed
RUN apk add --no-cache python3 make g++

COPY package*.json ./
RUN npm ci

COPY . .

# Production runtime stage
FROM node:22-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080

RUN apk add --no-cache curl && \
    mkdir -p /app/data/vault /app/backend/storage /app/database/backups

COPY --chown=node:node --from=builder /app /app

# Ensure runtime write directories are writable by the non-root application user.
RUN mkdir -p /app/backend/storage /app/data/vault /app/database/backups &&     chown -R node:node /app/backend/storage /app/data/vault /app/database/backups

# Run as non-root user
USER node

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:8080/health || exit 1

CMD ["node", "backend/src/server.js"]
