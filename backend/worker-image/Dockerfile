FROM node:22.15.1-bookworm-slim

ENV npm_config_ignore_scripts=true \
    npm_config_audit=false \
    npm_config_fund=false \
    npm_config_update_notifier=false

WORKDIR /opt
COPY backend/package.json backend/package-lock.json /opt/backend/
COPY frontend/package.json frontend/package-lock.json /opt/frontend/
RUN cd /opt/backend && npm ci --ignore-scripts --no-audit --no-fund \
 && cd /opt/frontend && npm ci --ignore-scripts --no-audit --no-fund

COPY backend/src/worker/sandbox.mjs /opt/worker/sandbox.mjs
COPY backend/src/worker/application.mjs /opt/worker/application.mjs
COPY backend/src/worker/integration.mjs /opt/worker/integration.mjs
COPY backend/test/generator.snapshot.json /opt/worker/snapshot.json

RUN chown -R node:node /opt
USER node
