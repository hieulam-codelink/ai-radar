FROM node:24-bookworm@sha256:94e2ee3f505eff24c7ce2b866a6df9285f9652c42c9beefd1070ec3effc13e1f
ENV CI="1"
COPY repo.bundle /tmp/repo.bundle
RUN git clone -b main /tmp/repo.bundle /app && rm /tmp/repo.bundle && git -C /app remote remove origin && chown -R root /app
WORKDIR /app
RUN test "$(git rev-parse HEAD)" = f22b99c954783365d357bc1dbb19dcd5924e06e3
RUN ["bash", "-lc", "npm install -g pnpm@11.9.0 && pnpm install --frozen-lockfile"]
RUN git cat-file -e f22b99c954783365d357bc1dbb19dcd5924e06e3
RUN ! git cat-file -e 3463817b49c6546c635f5eca867ad78289512679
RUN ! git cat-file -e 25ea87116eba32bced09dc705f4c2f523ff4ed09
RUN ! git cat-file -e cf49fc15bc8a2856742584eb5fb84ba8118976f4
