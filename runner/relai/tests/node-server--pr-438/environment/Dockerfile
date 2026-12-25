FROM node:24-bookworm@sha256:94e2ee3f505eff24c7ce2b866a6df9285f9652c42c9beefd1070ec3effc13e1f
ENV CI="1"
COPY repo.bundle /tmp/repo.bundle
RUN git clone -b main /tmp/repo.bundle /app && rm /tmp/repo.bundle && git -C /app remote remove origin && chown -R root /app
WORKDIR /app
RUN test "$(git rev-parse HEAD)" = e6efc12842780966df5f9c62097c43dc658addd6
RUN ["bash", "-lc", "npm install -g pnpm@11.9.0 && pnpm install --frozen-lockfile"]
RUN git cat-file -e e6efc12842780966df5f9c62097c43dc658addd6
RUN ! git cat-file -e 8917a8b140ba96b6298f905912eb4aaccd6592e2
RUN ! git cat-file -e d92b33d9dda56b8d5987d9ac3ec43a9cae9a3a72
RUN ! git cat-file -e fb716baa6ce0f602ebf5ce2c8c307ff4dc4bc84f
