# node-server--pr-441

## Evidence

Candidate `pr-441` starts at `fc6a1a57527abcd4dd421ca1c73ddd8db567e13f`. The [reference fix](solution/fix.patch) comes from `942a41794f010018f2d220d08ea11c72b24e8b97` (2026-12-14).

[Request](instruction.md) · [Origin and checks](task.toml) · [Environment](environment/Dockerfile) · [Hidden tests](tests/hidden/) · [Commands and globs](tests/params.json) · [Controls](controls/controls.json)

[Validation results](../../work/controls/tests/node-server--pr-441.json) · [Independent reviews](../../records/reviews/) · [Decisions](../../decisions.md)

Written from the merged pull request; its behavior matches what the regular HTTP path or the standard Response already does.

Local controls on `bc63c8c55f85fa00692e82a0ab4bb99e167028aa06dc0623a019c62fd3627eb0`

- `start` (ran, 8.0 s) fixes-the-bug=0.0
- `reference` (ran, 22.1 s) tests-untouched=1.0, fixes-the-bug=1.0, no-regressions=1.0, in-scope=1.0, typecheck=1.0, lint=1.0, format=1.0
- `first-command` (profile, 8.5 s) exit 0 in the profile check at fc6a1a57527a, on the exact start commit, 0 paths after all profile commands
- `alternative` (ran, 24.4 s) tests-untouched=1.0, fixes-the-bug=1.0, no-regressions=1.0, in-scope=1.0, typecheck=1.0, lint=1.0, format=1.0
- `aborts-after-answer` (ran, 6.1 s) fixes-the-bug=0.0
- `shared-signal` (ran, 6.1 s) fixes-the-bug=0.0
- `regression` (ran, 12.4 s) no-regressions=0.0


## Author notes

The original tests check one client and a refused upgrade. The hidden tests add two clients at once and a WebSocket that is closed later.
