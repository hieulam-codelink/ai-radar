# hono--pr-5809

## Evidence

Candidate `pr-5809` starts at `602ee7762c7fe2e1152a64ab963fdd38f190c0a7`. The [reference fix](solution/fix.patch) comes from `c025533af04e8b6adcc288ef752bd71dfdb22760` (2026-12-24).

[Request](instruction.md) · [Origin and checks](task.toml) · [Environment](environment/Dockerfile) · [Hidden tests](tests/hidden/) · [Commands and globs](tests/params.json) · [Controls](controls/controls.json)

[Validation results](../../work/controls/tests/hono--pr-5809.json) · [Independent reviews](../../records/reviews/) · [Decisions](../../decisions.md)

Written from the merged pull request; its behavior matches what the regular HTTP path or the standard Response already does.

Local controls on `f75979cc3ccda0bd19ba25418841764f588694b184311be933e8fe6f498bbbfd`

- `start` (ran, 8.5 s) fixes-the-bug=0.0
- `reference` (ran, 47.2 s) tests-untouched=1.0, fixes-the-bug=1.0, no-regressions=1.0, in-scope=1.0, typecheck=1.0, lint=1.0, format=1.0
- `first-command` (ran, 18.6 s) exit 0, 10 recorded workspace paths
- `alternative` (ran, 43.7 s) tests-untouched=1.0, fixes-the-bug=1.0, no-regressions=1.0, in-scope=1.0, typecheck=1.0, lint=1.0, format=1.0
- `loses-the-text` (ran, 27.0 s) fixes-the-bug=0.0, no-regressions=1.0
- `hides-invalid-success` (ran, 8.7 s) fixes-the-bug=0.0
- `regression` (ran, 24.1 s) no-regressions=0.0
- `always-body` (ran, 27.0 s) fixes-the-bug=0.0, no-regressions=1.0


## Author notes

The hidden tests add JSON with a charset, problem+json, cut-off and empty bodies, and the successful case.
