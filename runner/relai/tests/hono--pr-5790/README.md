# hono--pr-5790

## Evidence

Candidate `pr-5790` starts at `c025533af04e8b6adcc288ef752bd71dfdb22760`. The [reference fix](solution/fix.patch) comes from `7ae0ef752f46884059803bdb0bd013158f37668c` (2026-12-24).

[Request](instruction.md) · [Origin and checks](task.toml) · [Environment](environment/Dockerfile) · [Hidden tests](tests/hidden/) · [Commands and globs](tests/params.json) · [Controls](controls/controls.json)

[Validation results](../../work/controls/tests/hono--pr-5790.json) · [Independent reviews](../../records/reviews/) · [Decisions](../../decisions.md)

Written from the merged pull request; its behavior matches what the regular HTTP path or the standard Response already does.

Local controls on `d8956b096336878f43e2b9d92e3e937843ffcf56aaab404d7755a9c4483613c3`

- `start` (ran, 8.9 s) fixes-the-bug=0.0
- `reference` (ran, 52.8 s) tests-untouched=1.0, fixes-the-bug=1.0, no-regressions=1.0, in-scope=1.0, typecheck=1.0, lint=1.0, format=1.0
- `first-command` (ran, 17.7 s) exit 0, 10 recorded workspace paths
- `alternative` (ran, 51.1 s) tests-untouched=1.0, fixes-the-bug=1.0, no-regressions=1.0, in-scope=1.0, typecheck=1.0, lint=1.0, format=1.0
- `error-boundary-only` (ran, 34.0 s) fixes-the-bug=0.0, no-regressions=1.0
- `suspense-only` (ran, 33.5 s) fixes-the-bug=0.0, no-regressions=1.0
- `regression` (ran, 31.0 s) no-regressions=0.0
- `joined` (ran, 32.4 s) fixes-the-bug=0.0, no-regressions=1.0


## Author notes

The original tests check internal callbacks and markers. The hidden tests read the finished page.
