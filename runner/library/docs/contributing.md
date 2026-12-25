# Contributing

- The code is in `src`, one file per topic. The tests are in `test`.
- `data/holidays.csv` is edited by hand. `data/holidays.json` is built from it with `npm run holidays` and isn't kept in git.
- Only one test run can be active at a time. It writes its process number to `.test.lock` and removes the file when it ends.
