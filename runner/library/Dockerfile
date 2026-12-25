# The sample project that every task starts from. The fixed date keeps the start commit the same on every build.
FROM node:26-slim
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates curl procps && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY . .
RUN rm Dockerfile && export GIT_AUTHOR_DATE='2026-01-05T09:00:00Z' GIT_COMMITTER_DATE='2026-01-05T09:00:00Z' \
  && git init -q -b main && git add -A && git -c user.name=Library -c user.email=library@example.com commit -q -m 'Library loans'
