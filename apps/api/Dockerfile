FROM postgres:16-alpine
RUN apk add --no-cache nodejs npm
ENTRYPOINT []
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY prisma ./prisma
RUN npx prisma generate
COPY src ./src
COPY scripts ./scripts
COPY assets ./assets
COPY tsconfig.json ./tsconfig.json
RUN npm run build
COPY docker-start.sh ./docker-start.sh
RUN sed -i 's/\r$//' ./docker-start.sh
RUN chmod +x ./docker-start.sh
EXPOSE 3000
CMD ["./docker-start.sh"]
