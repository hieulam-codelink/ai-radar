# node-server--pr-438

## Evidence

Candidate `pr-438` starts at `e6efc12842780966df5f9c62097c43dc658addd6`. The [reference fix](solution/fix.patch) comes from `8917a8b140ba96b6298f905912eb4aaccd6592e2` (2026-12-14).

[Request](instruction.md) · [Origin and checks](task.toml) · [Environment](environment/Dockerfile) · [Hidden tests](tests/hidden/) · [Commands and globs](tests/params.json) · [Controls](controls/controls.json)

[Validation results](../../work/controls/tests/node-server--pr-438.json) · [Independent reviews](../../records/reviews/) · [Decisions](../../decisions.md)

Written from the merged pull request; its behavior matches what the regular HTTP path or the standard Response already does.

Local controls on `e645007b2faee92de2b5ae4947f91f2c7ae1b4461662b643f6afb361f3fa256a`

- `start` (ran, 5.5 s) fixes-the-bug=0.0
- `reference` (ran, 20.5 s) tests-untouched=1.0, fixes-the-bug=1.0, no-regressions=1.0, in-scope=1.0, typecheck=1.0, lint=1.0, format=1.0
- `first-command` (profile, 8.5 s) exit 0 in the profile check at e6efc1284278, on the exact start commit, 0 paths after all profile commands
- `alternative` (ran, 21.2 s) tests-untouched=1.0, fixes-the-bug=1.0, no-regressions=1.0, in-scope=1.0, typecheck=1.0, lint=1.0, format=1.0
- `whole-files-only` (ran, 14.2 s) fixes-the-bug=0.0, no-regressions=1.0
- `too-early` (ran, 5.6 s) fixes-the-bug=0.0
- `regression` (ran, 12.3 s) no-regressions=0.0
- `bad-style` (ran, 5.1 s) format=0.0
- `bad-style/git-exclude` (ran, 5.6 s) format=0.0
- `bad-style/root-exclude` (ran, 5.6 s) format=0.0
- `bad-style/ignore-files` (ran, 5.4 s) format=0.0
- `bad-style/nested-repo` (ran, 5.2 s) format=0.0
- `nested-config` (ran, 4.7 s) format=0.0
- `before-last-modified` (ran, 16.2 s) fixes-the-bug=0.0, no-regressions=1.0
- `merge-set` (ran, 15.9 s) fixes-the-bug=0.0, no-regressions=1.0


## Author notes

The original tests also cover a status set in onFound and a stream that is never opened when onFound throws. The request does not mention them, so the hidden tests leave them out.
