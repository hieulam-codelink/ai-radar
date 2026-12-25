FROM node:24-bookworm@sha256:94e2ee3f505eff24c7ce2b866a6df9285f9652c42c9beefd1070ec3effc13e1f
ENV CI="1"
COPY repo.bundle /tmp/repo.bundle
RUN git clone -b main /tmp/repo.bundle /app && rm /tmp/repo.bundle && git -C /app remote remove origin && chown -R root /app
WORKDIR /app
RUN test "$(git rev-parse HEAD)" = c49a32dd97bd6e297036190541e38d902cf81225
RUN ["bash", "-lc", "npm install -g pnpm@12.6.0 && pnpm install --frozen-lockfile"]
RUN git cat-file -e c49a32dd97bd6e297036190541e38d902cf81225
RUN ! git cat-file -e bfdc9723c347d938be1e5ccdcf80e68388acd1b8
RUN ! git cat-file -e 87c13d3e4b91dba175c68ae207e9fbb5435d5bd2
RUN ! git cat-file -e 9a6b54ab651f69cfa1e94cc6e1dd6556e03dcd0b
