# Development Dockerfile for Weather API Service
# This version supports hot reloading with nodemon

FROM node:18-alpine

# Set working directory
WORKDIR /app

# Copy package files
COPY backend/package*.json ./

# Install ALL dependencies (including dev dependencies)
RUN npm install

# Copy prisma schema
COPY backend/prisma ./prisma

# Set a dummy DATABASE_URL for Prisma generation (not used, just needed for validation)
ENV DATABASE_URL="mysql://dummy:dummy@localhost:3306/dummy"

# Generate Prisma Client
RUN npx prisma generate

# Copy application source
COPY backend/ ./

# Remove the dummy env var (will be set properly at runtime)
ENV DATABASE_URL=""

# Expose application port
EXPOSE 5000

# Create a startup script for development
RUN echo '#!/bin/sh' > /app/start-dev.sh && \
    echo 'echo "Waiting for database to be ready..."' >> /app/start-dev.sh && \
    echo 'sleep 5' >> /app/start-dev.sh && \
    echo 'echo "Running Prisma migrations..."' >> /app/start-dev.sh && \
    echo 'npx prisma migrate dev' >> /app/start-dev.sh && \
    echo 'echo "Starting development server with hot reload..."' >> /app/start-dev.sh && \
    echo 'npm run dev' >> /app/start-dev.sh && \
    chmod +x /app/start-dev.sh

# Run the development startup script
CMD ["/app/start-dev.sh"]
