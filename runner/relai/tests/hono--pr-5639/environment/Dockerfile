FROM node:24-bookworm@sha256:94e2ee3f505eff24c7ce2b866a6df9285f9652c42c9beefd1070ec3effc13e1f
ENV CI="1"
COPY repo.bundle /tmp/repo.bundle
RUN git clone -b main /tmp/repo.bundle /app && rm /tmp/repo.bundle && git -C /app remote remove origin && chown -R root /app
WORKDIR /app
RUN test "$(git rev-parse HEAD)" = 0e24cf650659915629e8b3c401a4799dc89604b3
RUN ["bash", "-lc", "npm install -g pnpm@12.6.0 && pnpm install --frozen-lockfile"]
RUN git cat-file -e 0e24cf650659915629e8b3c401a4799dc89604b3
RUN ! git cat-file -e 9995a384d90bc5aa42b70d7a761469e278ee5076
RUN ! git cat-file -e 51dc9b48076fb681709d3077fd8412c5a5a9b076
RUN ! git cat-file -e f8cbb4de69f76ad63261f27aded735030dd0823a
RUN ! git cat-file -e d73dfe1257204e1e0b1bab9c4baf905ab1d68128
