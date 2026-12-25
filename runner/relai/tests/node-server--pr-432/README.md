# node-server--pr-432

## Evidence

Candidate `pr-432` starts at `9e470d21f5cbe2af8815ea1c9ff6e53f2f6eb2a1`. The [reference fix](solution/fix.patch) comes from `3f42ffa908ebd932fdd5a2b951eda6e3a8a8b7b9` (2026-12-14).

[Request](instruction.md) · [Origin and checks](task.toml) · [Environment](environment/Dockerfile) · [Hidden tests](tests/hidden/) · [Commands and globs](tests/params.json) · [Controls](controls/controls.json)

[Validation results](../../work/controls/tests/node-server--pr-432.json) · [Independent reviews](../../records/reviews/) · [Decisions](../../decisions.md)

Written from the merged pull request; its behavior matches what the regular HTTP path or the standard Response already does.

Local controls on `9fbe86bc86e2f8d481ea8c9845f981144dbd804c53088592d05cdeab20eb087f`

- `start` (ran, 5.4 s) fixes-the-bug=0.0
- `reference` (ran, 18.6 s) tests-untouched=1.0, fixes-the-bug=1.0, no-regressions=1.0, in-scope=1.0, typecheck=1.0, lint=1.0, format=1.0
- `first-command` (ran, 8.1 s) exit 0, 2 recorded workspace paths
- `alternative` (ran, 18.4 s) tests-untouched=1.0, fixes-the-bug=1.0, no-regressions=1.0, in-scope=1.0, typecheck=1.0, lint=1.0, format=1.0
- `regression` (ran, 12.0 s) no-regressions=0.0
- `getter-only` (ran, 13.3 s) fixes-the-bug=0.0, no-regressions=1.0
- `spread-headers` (ran, 13.5 s) fixes-the-bug=0.0, no-regressions=1.0


## Author notes

One original test checks an internal cache key, which would reject other correct fixes. The hidden tests only use the public listener.
