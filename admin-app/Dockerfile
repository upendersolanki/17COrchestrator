# syntax=docker/dockerfile:1
# NOTE: This Dockerfile must be built from the project root directory to access shared types
# Build command: docker build -f admin-app/Dockerfile -t form17c/admin-app .

# Stage 1: prod deps only (for final image)
FROM node:20-alpine AS prod-deps
WORKDIR /app
COPY admin-app/package*.json ./
RUN npm install --omit=dev --production

# Stage 2: build (full deps)
FROM node:20-alpine AS build
WORKDIR /app
# Copy package files and install all dependencies
COPY admin-app/package*.json ./
RUN npm install

# Copy admin-app source first
COPY admin-app .

# Copy shared types to the location expected by tsconfig.json
# tsconfig has "@shared/*": ["../shared/src/*"], so from /app, it looks for /shared
COPY shared /shared

# Build args for production environment variables
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_APP_URL

# Set NODE_ENV to production for build to apply basePath
ENV NODE_ENV=production
# Pass build args to environment so Next.js can access them
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL

# Build Next.js app
RUN npm run build

# Stage 3: runtime (small, with only prod deps + built artifacts)
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# Add non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nextjs -u 1001

# Bring in built app and production node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/next.config.js ./
COPY --from=build /app/package*.json ./
COPY --from=prod-deps /app/node_modules ./node_modules

# Set correct permissions
RUN chown -R nextjs:nodejs /app

USER nextjs

# Expose port
EXPOSE 3001

# Health check - must check /admin/dashboard path (basePath is '/admin' and root redirects to /dashboard)
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3001/admin/dashboard', (r) => { process.exit(r.statusCode === 200 ? 0 : 1); })"

# Start application
CMD ["npm", "start"]
