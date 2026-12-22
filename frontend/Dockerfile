FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install

COPY . .

EXPOSE 5173

# Serveur de developpement Vite : il assure aussi le proxy vers le backend
CMD ["npm", "run", "dev"]
