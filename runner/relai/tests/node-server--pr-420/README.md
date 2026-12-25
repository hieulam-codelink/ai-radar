# node-server--pr-420

## Evidence

Candidate `pr-420` starts at `f22b99c954783365d357bc1dbb19dcd5924e06e3`. The [reference fix](solution/fix.patch) comes from `3463817b49c6546c635f5eca867ad78289512679` (2026-11-12).

[Request](instruction.md) · [Origin and checks](task.toml) · [Environment](environment/Dockerfile) · [Hidden tests](tests/hidden/) · [Commands and globs](tests/params.json) · [Controls](controls/controls.json)

[Validation results](../../work/controls/tests/node-server--pr-420.json) · [Independent reviews](../../records/reviews/) · [Decisions](../../decisions.md)

Written from the merged pull request; its behavior matches what the regular HTTP path or the standard Response already does.

Local controls on `b7459dfc970069580c4d7a694fdcb3352a2614456f651a2a91836241ce82223e`

- `start` (ran, 6.0 s) fixes-the-bug=0.0
- `reference` (ran, 23.5 s) tests-untouched=1.0, fixes-the-bug=1.0, no-regressions=1.0, in-scope=1.0, typecheck=1.0, lint=1.0, format=1.0
- `first-command` (profile, 8.4 s) exit 0 in the profile check at f22b99c95478, on the exact start commit, 0 paths after all profile commands
- `alternative` (ran, 21.0 s) tests-untouched=1.0, fixes-the-bug=1.0, no-regressions=1.0, in-scope=1.0, typecheck=1.0, lint=1.0, format=1.0
- `empty-only` (ran, 16.0 s) fixes-the-bug=0.0, no-regressions=1.0
- `buffers-everything` (ran, 6.5 s) fixes-the-bug=0.0
- `regression` (ran, 12.1 s) no-regressions=0.0
- `app-headers` (ran, 14.2 s) fixes-the-bug=0.0, no-regressions=1.0


## Author notes

The original tests build the response with the internal GlobalResponse. The hidden tests use the public overrideGlobalObjects option instead.
