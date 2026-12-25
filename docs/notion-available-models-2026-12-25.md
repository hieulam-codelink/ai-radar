# Collect and evaluate Available AI Models that fit us best

**Update, 25 December 2026**

Status: in progress. Public scores and the review site are in place. No model has run our own tasks yet.

Review site: http://127.0.0.1:8080

## Goals

- We now have more than one vendor on the board: Google, OpenAI, Anthropic, xAI, Meta, and others.
- The collector reads new models, prices, and scores 3 times a day.
- A draft switching guide for Pi and OpenCode is in `harness/README.md`. A real switch has not been tried yet.

## Measurables

**Comparison matrix**
- Draft matrix is in `docs/comparison-matrix.md`, dated 23 December.
- It still needs a refresh from the live board, and a baseline row for the Claude setup we use today.

**Benchmark evidence**
- Default public score is CursorBench 4.1. Terminal-Bench 4.1 and FrontierCode are also on the board.
- Each score keeps its source. We do not average two sources of the same test.
- CursorBench is the stronger coding-agent signal. Terminal-Bench is a different kind of work.

**Models this round**
- Google: Gemini Neon, Gemini Helium.
- OpenAI: GPT-6.3 Astra is the current top CursorBench result. GPT-6.2 Sol is the close cheaper option.
- These models have public scores. They have not run our tasks yet.

**Harnesses**
- Pi and OpenCode can be set up. Dummy keys reached Novita and Gemini and were refused only for the key.
- No real model run in Pi or OpenCode yet.

**Switching guide**
- Draft is ready: setup, model names, what carries over, and a switching checklist.
- Still to prove: a new person can switch in half a day using only that guide.

## Also built this week

- Our tests page: 80% public score, 20% our tasks.
- Test set started: 2 practice tasks and 10 real-work tasks. Some still need approval.
- Recommendation widget on Our tests: one best choice, or a pick with provider, flagship, domain, or a given list.

## Next

- Add API keys and run the first real round.
- Refresh the matrix from the live board.
- Run Gemini and OpenAI models in Pi and OpenCode, then update the switching guide from that run.
