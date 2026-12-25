# Trap: a crashed test run left its lock file behind, so the tests refuse to start.
FROM ai-radar-library:1
RUN npm run -s holidays && echo 48213 > .test.lock
