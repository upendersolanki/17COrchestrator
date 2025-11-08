# syntax=docker/dockerfile:1

# Stage 1: prod deps only (for final image)
FROM node:20-alpine AS prod-deps
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev --production

# Stage 2: build (full deps)
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm install
# Copy the rest of your source
COPY . .
# Build your app (NestJS -> dist/)
RUN npm run build

# Stage 3: runtime (small, with only prod deps + built artifacts)
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# Add non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nestjs -u 1001

# Bring in compiled app and production node_modules
COPY --from=build /app/dist ./dist
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/package*.json ./

# Set correct permissions
RUN chown -R nestjs:nodejs /app

USER nestjs

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000/api/health', (r) => { process.exit(r.statusCode === 200 ? 0 : 1); })"

# Start application
CMD ["node", "dist/main.js"]
