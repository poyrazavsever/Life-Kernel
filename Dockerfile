FROM node:22-alpine AS build
WORKDIR /app
# Install dependencies from the manifests first so source edits do not reinstall them.
COPY package.json package-lock.json ./
COPY apps/cli/package.json apps/cli/
COPY apps/mcp/package.json apps/mcp/
COPY apps/web/package.json apps/web/
COPY packages/core/package.json packages/core/
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:22-alpine
# These link the published image to this repository, so GitHub shows it under the repo and its license applies.
LABEL org.opencontainers.image.source="https://github.com/poyrazavsever/life-mentor-agent" \
      org.opencontainers.image.description="Self-hosted, Markdown-native context layer for planning with AI agents" \
      org.opencontainers.image.licenses="MIT"
ENV NODE_ENV=production
# A program the owner installs, and its sign-in, live in the state volume, so they survive a new image.
ENV HOME=/state/home PATH=/state/tools/bin:$PATH npm_config_cache=/tmp/npm npm_config_update_notifier=false
# /state is a named volume that must stay writable when the container runs as the host user (LIFE_MENTOR_UID),
# whatever that uid is, so it is world-writable with the sticky bit, like /tmp.
# git is needed for "history": "git" and `mentor-agent undo`. The vault is often a bind mount owned by the host
# user, which git would otherwise refuse as a "dubious ownership" repository. Only vaults under /vaults are trusted.
#
# openssh is for a backup in a private repository. ssh refuses to run as a user it cannot look up, so the usual user IDs
# (LIFE_MENTOR_UID) get a name here. bash and the C++ library are what Claude Code needs if the owner installs it
# (`mentor-agent agent install`); neither it nor Codex is part of the image.
RUN apk add --no-cache git openssh-client bash libgcc libstdc++ \
 && for id in $(seq 500 2100); do grep -q "^[^:]*:[^:]*:$id:" /etc/passwd || echo "u$id:x:$id:$id::/state/home:/bin/sh"; done > /tmp/users \
 && cat /tmp/users >> /etc/passwd && rm /tmp/users \
 && printf '#!/bin/sh\nexec node /app/apps/cli/dist/index.js "$@"\n' > /usr/local/bin/life-mentor && chmod 755 /usr/local/bin/life-mentor && ln -s life-mentor /usr/local/bin/mentor-agent \
 && git config --system --add safe.directory '/vaults/*' \
 && mkdir -p /state /vaults \
 && chown node:node /vaults \
 && chmod 1777 /state
WORKDIR /app
COPY --from=build --chown=node:node /app /app
USER node
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.LIFE_MENTOR_PORT||process.env.LIFEKERNEL_PORT||8787)+'/health').then((r)=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "apps/mcp/dist/http.js"]
