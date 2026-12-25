# To do: use a separate Anthropic API key for this project

Status: **not started** (recorded 23 Dec 2026). Nothing below has been set up yet.

Goal: spend from the separate key on this project only, under a different email, without touching the normal Claude Code login. No xhigh effort on this key.

Never write the key itself in this file, in `.env`, or in a chat.

## Steps

### In the Console, signed in with the other email
- [ ] Create a workspace for this project and limit the key to it
- [ ] Set an expiry date on the key, such as 30 days
- [ ] Set a monthly spend limit with email alerts

### On the Mac
- [ ] Store the key in the Keychain (the command asks for it):

  ```bash
  security add-generic-password -a "$USER" -s anthropic-model-eval -w
  ```

- [ ] Create `~/.claude-model-eval/settings.json`:

  ```json
  {
    "apiKeyHelper": "security find-generic-password -s anthropic-model-eval -w",
    "model": "opusplan",
    "maxEffortLevel": "high",
    "env": { "CLAUDE_CODE_DISABLE_ULTRATHINK": "1" }
  }
  ```

- [ ] Add the shortcut to `~/.zshrc`:

  ```bash
  alias claude-eval='CLAUDE_CONFIG_DIR=~/.claude-model-eval claude'
  ```

- [ ] If this folder becomes a git repo, run `git config user.email "<other email>"` inside it

### Check
- [ ] `claude-eval auth status` shows `api_key_helper`
- [ ] `claude auth status` still shows the normal login
- [ ] After one small task, the cost appears on the Console's Cost page

## Models and effort

| Work | Model | Effort |
|---|---|---|
| Planning (plan mode) | Opus 5.6 | Medium; high for hard decisions |
| Execution | Sonnet 5.6 | Medium; low for simple edits |

`opusplan` switches between the two. Each switch re-reads the conversation without the cache, so use one model for short tasks.

## Avoid
- `ANTHROPIC_API_KEY` in this project's `.env`: once loaded, `claude -p` always uses it, even from the normal profile.
- "Sign in with your Console account" at `/login`: it signs out the claude.ai login on this machine.
- Expecting history to carry over: the new profile starts without past chats or saved notes.

## What was tested
With a dummy key and a local stand-in server (Claude Code 2.1.357): the separate profile sent Opus 5.6 at medium in plan mode and Sonnet 5.6 at medium otherwise, and a request for xhigh ran at high. The normal login was unchanged. Not tested: a real key, the Keychain step, and an interactive session.

## Sources
- https://code.claude.com/docs/en/authentication
- https://code.claude.com/docs/en/settings
- https://code.claude.com/docs/en/settings-reference#maxeffortlevel
- https://code.claude.com/docs/en/model-config
