FROM node:22-alpine
WORKDIR /app
COPY server.mjs ./server.mjs
COPY profiles ./profiles
ENV SIMULATOR_TCP_PORT=4370 SIMULATOR_CONTROL_PORT=8787 SIMULATOR_STATE_FILE=/state/state.json
EXPOSE 4370/tcp 8787/tcp
CMD ["node", "server.mjs"]
