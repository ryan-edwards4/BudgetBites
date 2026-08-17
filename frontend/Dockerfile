# Dev-oriented image: runs the Vite dev server. Build context is
# ./frontend (see docker-compose.yml) since the frontend is self-contained.
FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install

RUN adduser --disabled-password --gecos "" appuser
USER appuser

COPY . .

EXPOSE 5173

# --host so the dev server is reachable from outside the container
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
