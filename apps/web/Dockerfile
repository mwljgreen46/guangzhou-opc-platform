FROM node:20-alpine
WORKDIR /app
COPY package.json ./
RUN npm install
COPY . .
# Build时注入API地址（对外暴露到浏览器的API地址用localhost:3001）
ARG NEXT_PUBLIC_API_URL=http://localhost:3001
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
RUN npm run build
EXPOSE 3000
CMD ["npm", "run", "start"]
