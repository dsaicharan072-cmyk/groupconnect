# ============================================================
# GroupConnect Production Multi-Stage Dockerfile
# ============================================================

# Stage 1: Build client and server
FROM node:20-alpine AS builder

WORKDIR /app

# Copy root and package definitions
COPY package*.json ./
COPY client/package*.json ./client/
COPY server/package*.json ./server/

# Install dependencies
RUN npm run install:all

# Copy source trees
COPY client ./client
COPY server ./server
COPY scripts ./scripts

# Build frontend and backend
RUN npm run build

# Stage 2: Production runner
FROM node:20-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001

COPY package*.json ./
COPY server/package*.json ./server/

# Install server production dependencies only
RUN npm install --omit=dev --prefix server

# Copy built artifacts
COPY --from=builder /app/client/dist ./client/dist
COPY --from=builder /app/server/dist ./server/dist

EXPOSE 3001

CMD ["node", "server/dist/index.js"]
