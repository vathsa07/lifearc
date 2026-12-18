FROM node:24-alpine
WORKDIR /app
COPY --chown=node:node package.json server*.mjs guild-api.mjs engine.js app.js styles.css index.html manifest.webmanifest sw.js icon.png icon-512.png ./
RUN mkdir -p /app/data && chown node:node /app/data
USER node
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=8080
ENV DB_PATH=/app/data/lifearc.sqlite
EXPOSE 8080
VOLUME ["/app/data"]
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD node -e "fetch('http://127.0.0.1:8080/api/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"
CMD ["node", "server.mjs"]
