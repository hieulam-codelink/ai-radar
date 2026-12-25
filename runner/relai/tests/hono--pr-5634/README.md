# hono--pr-5634

## Evidence

Candidate `pr-5634` starts at `ab74a8dd94e35784a2a456a47f35e8bbd61f9ab9`. The [reference fix](solution/fix.patch) comes from `0e24cf650659915629e8b3c401a4799dc89604b3` (2026-11-16).

[Request](instruction.md) · [Origin and checks](task.toml) · [Environment](environment/Dockerfile) · [Hidden tests](tests/hidden/) · [Commands and globs](tests/params.json) · [Controls](controls/controls.json)

[Validation results](../../work/controls/tests/hono--pr-5634.json) · [Independent reviews](../../records/reviews/) · [Decisions](../../decisions.md)

Written from the merged pull request; its behavior matches what the regular HTTP path or the standard Response already does.

Local controls on `2c3140cf42aab4ee661b6977d7eb6e96f32791dfc0f7f72a23e6715d3b97c4dc`

- `start` (ran, 8.6 s) fixes-the-bug=0.0
- `reference` (ran, 47.1 s) tests-untouched=1.0, fixes-the-bug=1.0, no-regressions=1.0, in-scope=1.0, typecheck=1.0, lint=1.0, format=1.0
- `first-command` (ran, 16.1 s) exit 0, 9 recorded workspace paths
- `alternative` (ran, 45.9 s) tests-untouched=1.0, fixes-the-bug=1.0, no-regressions=1.0, in-scope=1.0, typecheck=1.0, lint=1.0, format=1.0
- `checked-too-early` (ran, 29.0 s) fixes-the-bug=0.0, no-regressions=1.0
- `csp-only` (ran, 8.8 s) fixes-the-bug=0.0
- `default-changed` (ran, 8.8 s) fixes-the-bug=0.0
- `regression` (ran, 26.2 s) no-regressions=0.0
- `bad-style` (ran, 11.6 s) format=0.0
- `bad-style/git-exclude` (ran, 11.7 s) format=0.0
- `bad-style/root-exclude` (ran, 12.4 s) format=0.0
- `bad-style/ignore-files` (ran, 11.0 s) format=0.0
- `bad-style/nested-repo` (ran, 11.4 s) format=0.0


## Author notes

The hidden tests add a Response built by the handler, a second secureHeaders closer to the handler and a nonce.
