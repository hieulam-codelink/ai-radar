FROM node:24-bookworm@sha256:94e2ee3f505eff24c7ce2b866a6df9285f9652c42c9beefd1070ec3effc13e1f
ENV CI="1"
COPY repo.bundle /tmp/repo.bundle
RUN git clone -b main /tmp/repo.bundle /app && rm /tmp/repo.bundle && git -C /app remote remove origin && chown -R root /app
WORKDIR /app
RUN test "$(git rev-parse HEAD)" = 9e470d21f5cbe2af8815ea1c9ff6e53f2f6eb2a1
RUN ["bash", "-lc", "npm install -g pnpm@11.9.0 && pnpm install --frozen-lockfile"]
RUN git cat-file -e 9e470d21f5cbe2af8815ea1c9ff6e53f2f6eb2a1
RUN ! git cat-file -e 3f42ffa908ebd932fdd5a2b951eda6e3a8a8b7b9
RUN ! git cat-file -e 1490624642df293ae87f5b72c730f2f14a54dc8b
RUN ! git cat-file -e fa77f764085427f2732932ce0235eb0c17988ac8
RUN ! git cat-file -e 8bf0d7de0897a92e48b9dd58cc401a1a5d899ad9
