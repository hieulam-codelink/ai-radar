FROM node:24-bookworm@sha256:94e2ee3f505eff24c7ce2b866a6df9285f9652c42c9beefd1070ec3effc13e1f
ENV CI="1"
COPY repo.bundle /tmp/repo.bundle
RUN git clone -b main /tmp/repo.bundle /app && rm /tmp/repo.bundle && git -C /app remote remove origin && chown -R root /app
WORKDIR /app
RUN test "$(git rev-parse HEAD)" = fc6a1a57527abcd4dd421ca1c73ddd8db567e13f
RUN ["bash", "-lc", "npm install -g pnpm@11.9.0 && pnpm install --frozen-lockfile"]
RUN git cat-file -e fc6a1a57527abcd4dd421ca1c73ddd8db567e13f
RUN ! git cat-file -e 942a41794f010018f2d220d08ea11c72b24e8b97
RUN ! git cat-file -e fa45ccbc04af2f870b4bb5263ab4413e7cac53cc
RUN ! git cat-file -e 60eb26a0887468695df3ffa26c417ff1d1be61e4
