FROM node:24-alpine
WORKDIR /app
COPY package.json ./
COPY src/config-loader.js src/
COPY storage/*.js storage/
RUN chmod -R a+rX /app && mkdir -p /data && chown node:node /data
USER node
CMD ["node","storage/server.js"]
