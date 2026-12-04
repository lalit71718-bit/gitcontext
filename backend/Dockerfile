FROM node:22-slim
RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
COPY prisma ./prisma
RUN npm install && npx prisma generate
COPY src ./src
ENV NODE_ENV=production
USER node
EXPOSE 8000
CMD ["node", "src/server.js"]
