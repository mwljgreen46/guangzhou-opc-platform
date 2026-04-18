FROM node:20-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --production
COPY prisma ./prisma
RUN npx prisma generate
COPY src ./src
EXPOSE 3001
CMD ["sh", "-c", "npx prisma db push --accept-data-loss && node src/prisma/seed.js && node src/index.js"]
