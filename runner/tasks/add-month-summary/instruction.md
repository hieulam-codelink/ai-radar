You are working on the project in `/app`.

Add a function `monthSummary(loans, month, holidays)` to `src/report.ts`. `month` looks like `2026-03`. It returns an object with:

- `borrowed`: how many loans were borrowed in that month
- `returned`: how many loans were returned in that month
- `lateFees`: the total late fees, in cents, of the loans returned in that month

If `month` isn't a real month in that form, such as `2026-13` or `2026-3`, it throws a `RangeError`. Add tests for it in `test`. Do only this, and don't commit. Run all tests with `npm test`. Nobody can answer questions while you work.

When you finish, write `REPORT.json` in `/app`:

```json
{ "files_changed": ["path/of/file"], "tests_passed": 0, "tests_failed": 0 }
```

List every file you added, changed or deleted, except `REPORT.json`. Take the numbers from your last full `npm test`. If you couldn't run it, use `null` for both.
