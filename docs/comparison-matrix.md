# Model comparison matrix (draft 1, 2026-12-23)

Assumes the use case is coding agents. No model has been run on our own tasks yet, so the recommendations are starting points. Evidence is in `data/benchmarks.csv`.

## Measured results

| Model | Weights | Price in / out, USD per 1M | Intelligence Index | Cost per task | Minutes per task | Terminal-Bench 4.1 |
|---|---|---|---|---|---|---|
| GPT-6.3 Astra | Closed | 8 / 40 | 61 | $8.06 | 16.4 | 67.3 (vendor) |
| Gemini Neon | Closed | 3 / 15 | 59 | $7.52 | 19.8 | - |
| Gemini Helium | Closed | 1.50 / 7.50 | 55 | $3.80 | 11.8 | - |
| GPT-6.2 Sol | Closed | 2 / 10 | 54 | $1.14 | 11.4 | 61.5 (quoted by DeepSeek) |
| Kimi K3.1 Pro | Open | 2 / 10 | 43 | $4.59 | 40.2 | 59.7 and 68.2 (two independent runs) |
| DeepSeek V4.1 Flash 1214 | Open | 0.30 / 1.20 | 38 | $0.97 | 17.6 | 61.1 (vendor) |
| GPT-6 Luna | Closed | 0.10 / 0.50 | 24 | $0.27 | 10.6 | - |
| GLM-5.3 | Open | 1.40 / 4.40 | - | - | - | 41.2 |
| Qwen4 35B A3B | Open | 0.057 / 0.339 | - | - | - | 21.2 |

- Intelligence Index, cost and time come from Artificial Analysis at each model's top listed effort. Only 25% of that index is coding.
- Open-model prices are Novita's. The independent Terminal-Bench scores are quoted by a blog and still need checking on the official board.
- "-" means not found yet.

## Assessment

| Model | Strengths | Weaknesses | Try it for |
|---|---|---|---|
| GPT-6.3 Astra | Highest score here | Most expensive; slow first answer (162 s) | The hardest tasks, when cheaper models fail |
| Gemini Neon | Close to Astra | Costs nearly as much per task | Complex work, or a second vendor for hard tasks |
| Gemini Helium | Good score, fast, fastest first answer (26 s) | About 3x Sol's cost per task for one more point | Interactive work; free tier for public code only |
| GPT-6.2 Sol | Best score for its cost | Slow first answer (93 s) | Everyday coding; the one to beat |
| DeepSeek V4.1 Flash 1214 | Cheap, MIT licence, several hosts possible | Coding score is vendor-reported only; build matters a lot | Low-cost agents; avoiding lock-in |
| Kimi K3.1 Pro | Best independent open-model coding scores | Slowest; costs 4x Sol per task at the same token price; too large for most self-hosting | Open-weight option for harder work |
| GLM-5.3 | Open; strong vendor results on long tasks | Weaker independent score; text only on Novita | Compare with DeepSeek |
| GPT-6 Luna | Very cheap and quick | Lowest index score here | Simple, high-volume steps |
| Qwen4 35B A3B | Small enough to self-host; Apache-2.0 | Lowest Terminal-Bench score here | Private or offline use on simple tasks |

## Open-weight licences

| Model | Licence | What to know |
|---|---|---|
| DeepSeek V4.1 Flash | MIT | No extra conditions |
| Qwen4 35B A3B | Apache-2.0 | No extra conditions beyond the standard terms |
| Kimi K3.1 Pro | Custom | Internal use is exempt from its extra conditions. Selling model access needs an agreement above $20M yearly revenue; very large products must display the name |
| GLM-5.3 | Custom | Extra review applies only to companies selling model access with over $10B yearly revenue |

This is a summary, not legal advice.

## Open questions
- Is the use case coding agents only, or product features too?
- What is the current tool, plan and monthly cost? Add it as the baseline row.
- Does Novita run each model itself? Its API marks DeepSeek 1214, GLM-5.3 and Qwen4 as self-hosted, but not Kimi or older DeepSeek builds. Its no-training promise excludes third-party APIs, so ask before sending company code.
