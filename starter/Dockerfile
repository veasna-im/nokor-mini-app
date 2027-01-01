FROM node:22-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY public ./public
RUN mkdir /data && chown node:node /data
USER node
ENV PORT=8080 DATA_FILE=/data/users.json
VOLUME /data
EXPOSE 8080
CMD ["node", "src/main.js"]
