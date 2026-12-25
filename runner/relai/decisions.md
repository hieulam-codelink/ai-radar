# Decisions

Newest last. "Assumed" means the agent chose a default that the user can change.

## 2026-12-24
- **User:** use agent-eval-loop to build our own tasks. Public tests count for 80% of a candidate's score, our own for 20%.
- **User:** no tasks from their own projects yet. A public repository is fine.
- **Assumed:** start with `honojs/node-server`, because our backend uses it and its tests run in about a minute.
- **Assumed:** Solved means `fixes-the-bug` and `no-regressions` both pass. Stayed in scope means `in-scope` and `tests-untouched` both pass. Type, lint and format results stay in the logs.
- **Assumed:** no AI judges. The files in `evaluators/` are the tool's own copies, and nothing uses them. So nothing reports comments that switch off a style check, such as `prettier-ignore`.
- **Assumed:** the agent has no internet except its model's address (`address` in `runner/setups.json`), so it can't look up the real fix.
- One test is left out of the regression suite: it needs a file that the user can't read, and the container runs as root.
- The container image is pinned by digest. The style checks use only the project's own settings, not ones an agent adds in subfolders.
- Reviewed twice by a second agent. It found 6 gaps, and each is now covered by a stronger test or a known wrong solution.
- **User:** approved both tasks, `node-server--pr-440` and `node-server--pr-432`. Frozen the same day, after all 21 controls passed on these exact files.
- **User:** build 8 more tasks from `honojs/node-server` and one other public project, for their approval before they are locked.
- **Assumed:** the other project is `honojs/hono`: our backend is built on it, its license is MIT, and its tests run offline in about 20 seconds. Zod was looked at first and left out, because its install clashes with an unrelated package.
- **Assumed:** the mix is 3 from node-server and 5 from Hono, 6 bug fixes and 2 features, in different areas. All were merged after 1 November 2026. Changes that look like security patches were skipped, because a model might refuse them.
- One of Hono's own tests is left out of the regression suite: it fails by chance in about 1 of 100 runs.
- Reviewed by a second agent, which found 10 problems. See `records/reviews/coding-tasks-first-ten-2026-12-24.md`.
