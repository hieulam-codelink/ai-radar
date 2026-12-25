# Explore open weight models

**Update, 25 December 2026**

Status: in progress. The first open-weight shortlist, host list, and collection process are drafted. No open-weight model has run our own tasks yet.

Review site: http://127.0.0.1:8080

## Goals

- Current open-weight options are on the live board, including DeepSeek, Kimi, GLM, Qwen, and Amazon Ergo.
- A draft process for collecting and checking data is in `docs/how-we-explored.md`.
- The same note proposes how this could join the engineering radar. The radar owner has not reviewed it yet.

## Measurables

**Comparison matrix**
- Draft matrix compares open-weight models with vendor models: `docs/comparison-matrix.md`.
- Starting points, not final picks:
  - DeepSeek V4.1 Flash 1214: cheap, MIT licence.
  - Kimi K3.1 Pro: stronger independent coding scores, slower and larger.
  - Qwen4 35B A3B: small enough to self-host, weaker coding score.
- GLM-5.4 and Amazon Ergo are on the live board. The matrix still lists GLM-5.3 and needs a refresh.
- Each model still needs a verdict: which vendor model it could replace, or none.

**Deployment options besides Novita**
- Listed, not tested: `docs/deployment-options.md`.
- Shortlist: OpenRouter, Bedrock or Foundry if we already have that cloud, and Qwen on our own machine if code must stay inside.
- Still to check: each host’s data policy, and Novita’s location.

**How we explore**
- Draft process: find the newest build, record price and licence from the source, keep the exact score and harness, then check a second source.
- Rules from mistakes so far: record the exact build, open the original board, and match the benchmark to the work.

## Next

- Refresh the matrix with GLM-5.4, Amazon Ergo, and current scores.
- Write a first verdict for DeepSeek, Kimi, GLM, and Qwen.
- Ask the engineering radar owner to review the process note.
- Run DeepSeek on our tasks once keys and the first round are ready.
