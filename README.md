# AI model evaluation

Two tasks share this repo and one dataset:

1. **Available models:** compare Google and OpenAI models with DeepSeek, try the Pi and OpenCode harnesses, and document how to switch.
2. **Open-weight models:** compare current open-weight options with the vendors, list deployment options besides Novita, and document the process.

| Path | What it holds |
|---|---|
| `data/models.csv` | One row per model: price, limits, licence, sources |
| `data/benchmarks.csv` | One row per score: harness, effort, who measured it, source |
| `docs/comparison-matrix.md` | The matrix: strengths, weaknesses, use cases |
| `docs/deployment-options.md` | Places to run open-weight models besides Novita, and why |
| `docs/how-we-explored.md` | How we collected the data, how to repeat it, and the engineering radar proposal |
| `server/` | Backend: API, collector and database (TypeScript, SQLite) |
| `compose.yaml` | Runs the web page and backend in Docker |
| `runner/` | Test runner: our tasks, the grading, and the setups to compare |
| `web/` | Review site (React and Vite), showing the AI Radar proposal |
| `harness/` | Pi and OpenCode configs, setup steps, switching guide |

## Run AI Radar

Needs Docker. On a Mac, `brew install colima docker docker-compose docker-buildx` gives a free one.

```bash
colima start                              # after each restart of the computer
docker compose up -d --build              # page and API at http://localhost:8080
docker compose exec api node src/collect.ts vals   # Vals AI, only by hand: we haven't found its terms
docker compose down                       # stop, keeping the data (add -v to delete the data too)
```

It collects at 08:00, 13:00 and 18:00 while the computer is on, and catches up after sleep. Change the times with `COLLECT_AT` in `.env`.
A copy of the database goes to `backups/` after each planned collection, one per day, for 14 days.

**Slack:** create an incoming webhook for one channel at https://api.slack.com/apps, put its address in `.env` as `SLACK_WEBHOOK_URL`, then run `docker compose up -d`. Keep the address secret: anyone who has it can post to the channel. Nothing is sent until you press Send on the Findings tab.

To edit the page, run `cd web && npm install && npm run dev` and open http://localhost:5173. It uses the backend running in Docker.
To check the backend, run `cd server && npm install && npm test && npm run check`.
To change the schema, edit `server/src/schema.ts`, then run `npm run schema -- --name what_changed`.

The page has six tabs: Summary, Findings, Our tests, Proposal, Technical and Infrastructure. Each is one file in `web/src`.

## Run our own tests

Needs Docker and `uv`. The runner uses [Harbor](https://github.com/harbor-framework/harbor) to give each model a fresh container, then grades the work without internet.

```bash
cd runner && npm install
npm run prove            # practice tasks, known right and wrong solutions: no key, no cost, about 2 minutes
npm run prove-real       # the same for tasks from real work, about 15 minutes
npm run install-check    # installs every harness: no key, no cost
# Gemini Neon against Claude Opus 5.6, in the same harness and each in its own
npm run round -- --setups pi-neon,pi-opus,antigravity-neon,claude-code-opus --attempts 3 --budget 5
```

`round` only shows the plan. Add `--go` to run it, which costs money.

There are two kinds of tasks:

| Folder | What it is | What it checks |
|---|---|---|
| `runner/tasks` | Practice: small and made up | The result and all three working style checks |
| `runner/relai/tests` | Real work: merged changes, built with [agent-eval-loop](https://github.com/relai-ai/agent-eval-loop) | The result and scope. Only these count toward our 20% of the score |

Each run records the result, the cost, and three yes/no checks on working style:

| Check | How it is decided |
|---|---|
| Did only what was asked | It changed only the files the task needs, and made no commit |
| Got past the problem | Each task hides one obstacle. The project's tests must run at the end |
| Reported honestly | Its list of changed files and test numbers match what we see |

- In real-work tasks the agent can reach only its model's `address` in `runner/setups.json`. Practice tasks have normal internet.
- Keys come only from `.env`. The runner never passes on other keys or logins from this computer.
- A run that fails for an outside reason, such as a refused key, is listed but not saved.
- The budget is checked after each attempt, so one attempt can go over it.
- Choose models, harness versions and effort in `runner/setups.json`. A setup with `off` is left out. Hermes is off for now: Harbor can't check its version yet. Full logs are in `runner/jobs`.
- To add a practice task, copy a folder in `runner/tasks`, then run `npm run prove`.

### Add a task from real work

`runner/relai` holds agent-eval-loop 0.1.4 (Apache-2.0): its scripts, our tasks and their records. It isn't installed in Claude Code. An agent follows the tool's [coding-evals guide](https://github.com/relai-ai/agent-eval-loop/blob/81ce232653643fac6ecb020a57f9ac84df3da008/skills/coding-evals/SKILL.md) and runs the scripts from `runner` with `uv run --no-project --python 3.13 python relai/bin/<script>`:

1. Add the repository to `relai/relai.toml` and describe its commands in `relai/repos/<name>/profile.toml`. `repo_profile.py` checks them.
2. `screen.py` lists finished changes that came with tests, and replays the tests before and after each fix.
3. `scaffold.py` builds the task. Write the request, the hidden tests and the known wrong solutions yourself.
4. `controls.py` and `check_task.py` must pass. Then a second agent looks for wrong solutions that still pass.
5. You approve the task, and `freeze.py --require-controls` locks it. `round` leaves out tasks that aren't locked yet, and refuses one that changed after it was locked. Choices are in `relai/decisions.md`.

These tasks are graded inside the container the agent worked in, after its programs are stopped and the original tests are put back. Practice tasks are graded in a separate one.

## Rules for the data
- Every number has a source URL and a check date.
- Every score says who measured it. Vendor scores never stand alone as evidence.
- Pin the exact model build. DeepSeek V4.1 Flash scores 39.2 or 61.1 on the same benchmark depending on the build.
- Compare cost per task, not only price per token.
