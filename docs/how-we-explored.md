# How we explored the models, and how to repeat it (draft, 2026-12-24)

Follow these steps to add or refresh a model. Parts marked **Proposal** still need the team's agreement.

## Steps

| Step | What to do | Where it goes |
|---|---|---|
| 1. Find | Check the vendor's own release page and Hugging Face account for the newest version and exact build | Shortlist |
| 2. Collect | Record price, limits and licence from the vendor or host, never from a blog | `data/models.csv` |
| 3. Score | Record each benchmark score with its version, harness, effort, who ran it and the date | `data/benchmarks.csv` |
| 4. Check | Look for a second group that ran the test itself, then give the score a confidence label | `data/benchmarks.csv` (column to be added) |
| 5. Test | Run our own tasks, 3 times each, changing only the model or only the harness | Results file (to be created) |
| 6. Compare | Write strengths, weaknesses and use cases from steps 2 to 5 | `docs/comparison-matrix.md` |
| 7. Share | Post what changed and why it matters | One channel, to be chosen |

## Where to look

| Need | Source |
|---|---|
| New open-weight releases | The vendor's Hugging Face account |
| Hosts and prices | OpenRouter's public API, the host's own model list |
| General quality, cost and time per task | Artificial Analysis |
| Coding scores | Terminal-Bench board, Vals AI |
| Vendor claims | Release posts and model cards, always marked "vendor" |

## Confidence labels
- **Confirmed:** two groups ran it themselves and roughly agree.
- **Single source:** one independent group ran it.
- **Vendor only:** a claim until someone else confirms it.

If two scores differ, explain why. Do not average them.

## What went wrong, and the rule we took from it

| What happened | Rule |
|---|---|
| We first quoted DeepSeek V4.1 Flash at 38.5, which was the October build. The December build's vendor score is 61.1 | Always record the exact build |
| GLM-5.4 came out on 1 December, but our 23 December matrix lists GLM-5.3 | Check the vendor's newest release first |
| Kimi K3.1 Pro has two Terminal-Bench 4.1 scores, 59.7 and 68.2 | Record the harness and who ran the test |
| Five scores were quoted from a blog, not read at the source | Open the original board before using a score |
| We used a general index as "quality", but only 25% of it is coding | Match the benchmark to the use case |
| OpenCode failed on new models until its model list was refreshed | Refresh the harness before testing |

## Keeping it current (Proposal)
- **When:** once a month, and when a listed vendor releases a model or changes a price.
- **Who:** one named owner, to be chosen.
- **What:** repeat steps 1 to 4 for every model. Repeat step 5 only for models that could replace a current pick.

## Could this join the engineering radar? (Proposal)
Yes, if each entry has a source and a review date. These are common radar levels, to be renamed to match ours:

| Level | A model or harness qualifies when |
|---|---|
| Assess | It is in the matrix, with sourced price, licence and at least one independent score |
| Trial | It has run our own tasks in one harness, and its data rules are acceptable |
| Adopt | It does at least as well as today's baseline in two harnesses, and a backup host or model is ready |
| Hold | Its licence, data rules, price or results rule it out, with the reason written down |

By these rules nothing is above Assess today, because we have not run our own tasks yet.

## Still to do
- Replace GLM-5.3 with GLM-5.4, or explain why not.
- Look at Amazon Ergo, an open-weight model released on 1 December 2026.
- Read the five second-hand scores at their source.
- Add the current Claude setup as the baseline row.
