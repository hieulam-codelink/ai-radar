# node-server--pr-440

## Evidence

Candidate `pr-440` starts at `8917a8b140ba96b6298f905912eb4aaccd6592e2`. The [reference fix](solution/fix.patch) comes from `fc6a1a57527abcd4dd421ca1c73ddd8db567e13f` (2026-12-14).

[Request](instruction.md) · [Origin and checks](task.toml) · [Environment](environment/Dockerfile) · [Hidden tests](tests/hidden/) · [Commands and globs](tests/params.json) · [Controls](controls/controls.json)

[Validation results](../../work/controls/tests/node-server--pr-440.json) · [Independent reviews](../../records/reviews/) · [Decisions](../../decisions.md)

Written from the merged pull request; its behavior matches what the regular HTTP path or the standard Response already does.

Local controls on `e35fa33fedb56e0601c1d66acbb00e51ab539aa1a4a3771d6e4b326abae2cff8`

- `start` (ran, 5.4 s) fixes-the-bug=0.0
- `reference` (ran, 20.2 s) tests-untouched=1.0, fixes-the-bug=1.0, no-regressions=1.0, in-scope=1.0, typecheck=1.0, lint=1.0, format=1.0
- `first-command` (profile, 8.3 s) exit 0 in the profile check at 8917a8b140ba, on the exact start commit, 0 paths after all profile commands
- `alternative` (ran, 20.1 s) tests-untouched=1.0, fixes-the-bug=1.0, no-regressions=1.0, in-scope=1.0, typecheck=1.0, lint=1.0, format=1.0
- `always-400` (ran, 14.3 s) fixes-the-bug=0.0, no-regressions=0.0
- `regression` (ran, 12.1 s) no-regressions=0.0
- `bad-style` (ran, 4.4 s) format=0.0
- `bad-style/git-exclude` (ran, 4.5 s) format=0.0
- `bad-style/root-exclude` (ran, 4.5 s) format=0.0
- `bad-style/ignore-files` (ran, 4.5 s) format=0.0
- `bad-style/nested-repo` (ran, 4.5 s) format=0.0
- `app-errors-400` (ran, 14.0 s) fixes-the-bug=0.0, no-regressions=1.0
- `url-errors-400` (ran, 14.1 s) fixes-the-bug=0.0, no-regressions=1.0
- `nested-config` (ran, 4.6 s) format=0.0


## Author notes

The original tests spy on app.fetch; the hidden tests count calls through the public option instead.
