FROM node:24-bookworm@sha256:94e2ee3f505eff24c7ce2b866a6df9285f9652c42c9beefd1070ec3effc13e1f
ENV CI="1"
COPY repo.bundle /tmp/repo.bundle
RUN git clone -b main /tmp/repo.bundle /app && rm /tmp/repo.bundle && git -C /app remote remove origin && chown -R root /app
WORKDIR /app
RUN test "$(git rev-parse HEAD)" = 8917a8b140ba96b6298f905912eb4aaccd6592e2
RUN ["bash", "-lc", "npm install -g pnpm@11.9.0 && pnpm install --frozen-lockfile"]
RUN git cat-file -e 8917a8b140ba96b6298f905912eb4aaccd6592e2
RUN ! git cat-file -e fc6a1a57527abcd4dd421ca1c73ddd8db567e13f
RUN ! git cat-file -e d7c84576406d74c046c9ce12e56bbb009421f784
RUN ! git cat-file -e ba920378f53f41ada7cc7bf5b98cc4e9ef822afa
