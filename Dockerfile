FROM node:26-bookworm

WORKDIR /app

# Copy and install dependencies
COPY package*.json ./
RUN npm ci && npx playwright install --with-deps chromium webkit

# Copy test files
COPY . .

# Run tests inside the container
CMD ["npx", "playwright", "test"]
