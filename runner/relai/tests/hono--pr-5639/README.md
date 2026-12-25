# hono--pr-5639

## Evidence

Candidate `pr-5639` starts at `0e24cf650659915629e8b3c401a4799dc89604b3`. The [reference fix](solution/fix.patch) comes from `9995a384d90bc5aa42b70d7a761469e278ee5076` (2026-11-16).

[Request](instruction.md) · [Origin and checks](task.toml) · [Environment](environment/Dockerfile) · [Hidden tests](tests/hidden/) · [Commands and globs](tests/params.json) · [Controls](controls/controls.json)

[Validation results](../../work/controls/tests/hono--pr-5639.json) · [Independent reviews](../../records/reviews/) · [Decisions](../../decisions.md)

Written from the merged pull request; its behavior matches what the regular HTTP path or the standard Response already does.

Local controls on `80bccd2e3be533b492e5873fd274332f1773175abcac82f00e7a31c0360ef5ae`

- `start` (ran, 8.8 s) fixes-the-bug=0.0
- `reference` (ran, 46.2 s) tests-untouched=1.0, fixes-the-bug=1.0, no-regressions=1.0, in-scope=1.0, typecheck=1.0, lint=1.0, format=1.0
- `first-command` (ran, 16.1 s) exit 0, 9 recorded workspace paths
- `alternative` (ran, 44.9 s) tests-untouched=1.0, fixes-the-bug=1.0, no-regressions=1.0, in-scope=1.0, typecheck=1.0, lint=1.0, format=1.0
- `verify-only` (ran, 29.5 s) fixes-the-bug=0.0, no-regressions=1.0
- `missing-typ-accepted` (ran, 8.9 s) fixes-the-bug=0.0
- `exact-text` (ran, 8.7 s) fixes-the-bug=0.0
- `regression` (ran, 26.7 s) no-regressions=0.0
- `skips-crit` (ran, 29.2 s) fixes-the-bug=0.0, no-regressions=1.0
- `last-part` (ran, 29.5 s) fixes-the-bug=0.0, no-regressions=1.0


## Author notes

The original tests call the internal isTokenHeader with a second argument. The hidden tests use only the public functions.
