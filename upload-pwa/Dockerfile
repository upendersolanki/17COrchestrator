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

# Build args for production environment variables
ARG NEXT_PUBLIC_API_URL

# Set NODE_ENV to production for build
ENV NODE_ENV=production
# Pass build arg to environment so Next.js can access it
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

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
COPY --from=build /app/public ./public
COPY --from=build /app/next.config.js ./
COPY --from=build /app/package*.json ./
COPY --from=prod-deps /app/node_modules ./node_modules

# Set correct permissions
RUN chown -R nextjs:nodejs /app

USER nextjs

# Expose port
EXPOSE 3002

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3002', (r) => { process.exit(r.statusCode === 200 ? 0 : 1); })"

# Start application
CMD ["npm", "start"]
