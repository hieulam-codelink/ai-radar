FROM node:24-bookworm@sha256:94e2ee3f505eff24c7ce2b866a6df9285f9652c42c9beefd1070ec3effc13e1f
ENV CI="1"
COPY repo.bundle /tmp/repo.bundle
RUN git clone -b main /tmp/repo.bundle /app && rm /tmp/repo.bundle && git -C /app remote remove origin && chown -R root /app
WORKDIR /app
RUN test "$(git rev-parse HEAD)" = ab74a8dd94e35784a2a456a47f35e8bbd61f9ab9
RUN ["bash", "-lc", "npm install -g pnpm@12.6.0 && pnpm install --frozen-lockfile"]
RUN git cat-file -e ab74a8dd94e35784a2a456a47f35e8bbd61f9ab9
RUN ! git cat-file -e 0e24cf650659915629e8b3c401a4799dc89604b3
RUN ! git cat-file -e ced4b5a46a3698bd14e739c2d76f314b45b4019a
RUN ! git cat-file -e 1962462dd9c2cb2fdbd45c7674fff265b8961631
