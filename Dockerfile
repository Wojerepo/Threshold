# Dedicated THRESHOLD server (also serves the web client).
#   docker build -t threshold . && docker run -p 2567:2567 -v threshold-data:/data threshold
FROM node:22-slim AS build
WORKDIR /src
RUN corepack enable
ENV ELECTRON_SKIP_BINARY_DOWNLOAD=1
COPY . .
RUN pnpm install --frozen-lockfile && pnpm build

FROM node:22-slim
WORKDIR /app
COPY --from=build /src/packages/server/dist ./
RUN mkdir /data && chown node /data
USER node
ENV NODE_ENV=production THRESHOLD_DATA=/data
VOLUME /data
EXPOSE 2567
HEALTHCHECK --interval=30s --timeout=4s CMD node -e "fetch('http://127.0.0.1:2567/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "--disable-warning=ExperimentalWarning", "main.mjs"]
