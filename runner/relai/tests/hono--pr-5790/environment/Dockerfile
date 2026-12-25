FROM node:24-bookworm@sha256:94e2ee3f505eff24c7ce2b866a6df9285f9652c42c9beefd1070ec3effc13e1f
ENV CI="1"
COPY repo.bundle /tmp/repo.bundle
RUN git clone -b main /tmp/repo.bundle /app && rm /tmp/repo.bundle && git -C /app remote remove origin && chown -R root /app
WORKDIR /app
RUN test "$(git rev-parse HEAD)" = c025533af04e8b6adcc288ef752bd71dfdb22760
RUN ["bash", "-lc", "npm install -g pnpm@12.6.0 && pnpm install --frozen-lockfile"]
RUN git cat-file -e c025533af04e8b6adcc288ef752bd71dfdb22760
RUN ! git cat-file -e 7ae0ef752f46884059803bdb0bd013158f37668c
RUN ! git cat-file -e bcdce8fe6514c61f4d2f61c4c31e4bb5de29d44b
RUN ! git cat-file -e b6d930315c5c305a47ab21a1f686270b6c80293f
RUN ! git cat-file -e 25a79cb4dfefeaa84d6c1ab32dab7d5752ab1191
