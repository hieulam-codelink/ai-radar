FROM node:24-bookworm@sha256:94e2ee3f505eff24c7ce2b866a6df9285f9652c42c9beefd1070ec3effc13e1f
ENV CI="1"
COPY repo.bundle /tmp/repo.bundle
RUN git clone -b main /tmp/repo.bundle /app && rm /tmp/repo.bundle && git -C /app remote remove origin && chown -R root /app
WORKDIR /app
RUN test "$(git rev-parse HEAD)" = 602ee7762c7fe2e1152a64ab963fdd38f190c0a7
RUN ["bash", "-lc", "npm install -g pnpm@12.6.0 && pnpm install --frozen-lockfile"]
RUN git cat-file -e 602ee7762c7fe2e1152a64ab963fdd38f190c0a7
RUN ! git cat-file -e c025533af04e8b6adcc288ef752bd71dfdb22760
RUN ! git cat-file -e d02872e6a2deb544e4ae66da2e16dd3711e58ef2
RUN ! git cat-file -e 0a7012b7a194312eb4a6861708cb3a53022f25b2
