# Harness setup and switching (draft)

Tested on 2026-12-23 with Pi 1.11.0 and OpenCode 1.19.6. Using dummy keys, both harnesses reached Novita and Gemini and were refused only for the key. No real model run has been done yet.

## Setup

```bash
npm install -g @earendil-works/pi-coding-agent opencode-ai
cp .env.example .env            # add your keys
set -a; source .env; set +a
```

**Pi:** Novita is not built in, so copy the config. If `~/.pi/agent/models.json` already exists, merge it instead.

```bash
mkdir -p ~/.pi/agent && cp -n harness/pi/models.json ~/.pi/agent/models.json
pi --model novita/deepseek/deepseek-v4.1-flash-1214
```

**OpenCode:** Novita is built in as `novita-ai`. Refresh the model list first, or new models fail with "Unexpected server error".

```bash
opencode models --refresh
cp harness/opencode/opencode.json /path/to/test-project/
opencode                        # run inside the test project
```

## Same model, different names

| Model | Pi | OpenCode |
|---|---|---|
| DeepSeek V4.1 Flash | `novita/deepseek/deepseek-v4.1-flash-1214` | `novita-ai/deepseek/deepseek-v4.1-flash-1214` |
| Gemini Helium | `google/gemini-helium` | `google/gemini-helium` |
| Gemini Neon | `google/gemini-4-neon` | `google/gemini-4-neon` |
| GPT-6.2 Sol | `openai/gpt-6.2-sol` | `openai/gpt-6.2-sol` |

## Safety
Pi does not ask before running commands and has no built-in sandbox. OpenCode's documented base policy also allows most actions. Run both in a container or a throwaway clone, without production credentials.

## What carries over when you switch

| Item | Pi | OpenCode | To stay portable |
|---|---|---|---|
| Project instructions | `AGENTS.md` or `CLAUDE.md` | `AGENTS.md`, else `CLAUDE.md` | Keep one `AGENTS.md` |
| Skills | `.pi/skills`, `.agents/skills` | `.opencode/skills`, `.claude/skills`, `.agents/skills` | Use `.agents/skills` |
| MCP servers | `pi mcp add` | `opencode mcp add` | Set up in each harness |
| Change model | `/model` | `/models` | Pin exact IDs in this repo |
| Usage and cost | `/session` | `opencode stats` | Record per task |

## Switching checklist
1. Move instructions to `AGENTS.md` and skills to `.agents/skills`.
2. Set up keys, providers and MCP servers in the new harness.
3. Run the same tasks in both harnesses with the same model and effort.
4. Compare tasks solved, cost and time, then decide.
5. Keep the old setup until the new one has passed.
