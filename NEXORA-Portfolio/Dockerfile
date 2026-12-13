FROM node:24-bookworm-slim
ENV NODE_ENV=production PORT=8785 HOST=0.0.0.0
WORKDIR /app
COPY --chown=node:node server.js index.html app.js styles.css ./
COPY --chown=node:node assets/ ./assets/
USER node
EXPOSE 8785
CMD ["node", "server.js"]