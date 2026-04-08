FROM node:22-alpine

WORKDIR /app

COPY package.json ./
COPY bin ./bin
COPY packages ./packages
COPY tests ./tests
COPY docs ./docs

EXPOSE 4174

ENV NODE_ENV=production
ENV DASHBOARD_PORT=4174

CMD ["node", "bin/dashboard-preview.js"]
