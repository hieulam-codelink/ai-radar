# hono--pr-5637

## Evidence

Candidate `pr-5637` starts at `c49a32dd97bd6e297036190541e38d902cf81225`. The [reference fix](solution/fix.patch) comes from `bfdc9723c347d938be1e5ccdcf80e68388acd1b8` (2026-11-16).

[Request](instruction.md) · [Origin and checks](task.toml) · [Environment](environment/Dockerfile) · [Hidden tests](tests/hidden/) · [Commands and globs](tests/params.json) · [Controls](controls/controls.json)

[Validation results](../../work/controls/tests/hono--pr-5637.json) · [Independent reviews](../../records/reviews/) · [Decisions](../../decisions.md)

Written from the merged pull request; its behavior matches what the regular HTTP path or the standard Response already does.

Local controls on `d9dd183b23033e2f93fbd8dfabce7a9c437c5218261741da26d310f16be68076`

- `start` (ran, 10.5 s) fixes-the-bug=0.0
- `reference` (ran, 49.6 s) tests-untouched=1.0, fixes-the-bug=1.0, no-regressions=1.0, in-scope=1.0, typecheck=1.0, lint=1.0, format=1.0
- `first-command` (ran, 22.2 s) exit 0, 9 recorded workspace paths
- `alternative` (ran, 49.0 s) tests-untouched=1.0, fixes-the-bug=1.0, no-regressions=1.0, in-scope=1.0, typecheck=1.0, lint=1.0, format=1.0
- `outer-component-only` (ran, 29.8 s) fixes-the-bug=0.0, no-regressions=1.0
- `new-rows` (ran, 10.3 s) fixes-the-bug=0.0
- `regression` (ran, 29.9 s) no-regressions=0.0
- `skip-child-update` (ran, 33.5 s) fixes-the-bug=0.0, no-regressions=1.0
- `last-undefined` (ran, 33.2 s) fixes-the-bug=0.0, no-regressions=1.0


## Author notes

The hidden tests try all 24 orders of four rows in four layouts, with the state in the row or in a nested component, and with the updates in either order or scheduled. They also update one row later, and show a row that was empty.
