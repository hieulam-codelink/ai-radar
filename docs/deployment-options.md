# Where to run open-weight models besides Novita (draft, 2026-12-24)

This is a list of options and why each may be worth a look. We have not tested any of them.

## Options

| Option | Type | Which of our models | Why look into it | Watch out for |
|---|---|---|---|---|
| **OpenRouter** | Router to many hosts | All four | One key, 16 to 46 hosts per model, moves to the next host if one fails. Can be limited to hosts that keep no data | 5.5% fee when buying credits by card. Hosts differ in precision and data rules, so pin the host when testing |
| **Hugging Face Inference Providers** | Router to many hosts | All four | One token, OpenAI-compatible, no markup on host prices | Fewer hosts: 13 for DeepSeek and GLM, 10 for Kimi, 4 for Qwen |
| **Fireworks, Together, DeepInfra** | Direct hosts, like Novita | DeepSeek, Kimi, GLM. Qwen only on DeepInfra | Closest replacements for Novita, often cheaper | Cheaper "spot" and "flex" tiers are not the same service as the standard one |
| **Amazon Bedrock** | Company cloud | GLM-5.3 and 5.4, Kimi K3.1 Pro (Highspeed) | Useful if the company already has AWS contracts and access rules | No DeepSeek V4 or Qwen4 listed. Kimi costs twice Novita's price |
| **Microsoft Foundry** | Company cloud | DeepSeek V4.1 Flash (preview), Kimi K3.1 Pro | Same reason, for Azure | No GLM or Qwen4 listed. The DeepSeek build is not shown |
| **DeepSeek's own API** | Model vendor | DeepSeek | Half of Novita's price | Its privacy policy says data is stored in China and may be used for training, with an opt-out. It does not say clearly whether API calls are covered |
| **Self-hosting** | Our own or rented GPUs | Qwen is realistic, DeepSeek is heavy | Code never leaves our machines | See the sizes below. We would run and maintain it ourselves |

Google Cloud is not in the table because its model list could not be read yet.

## Prices, USD per 1M tokens in / out

| Host | DeepSeek V4.1 Flash 1214 | Kimi K3.1 Pro | GLM-5.3 | Qwen4 35B A3B |
|---|---|---|---|---|
| **Novita** | 0.30 / 1.20 | 2.00 / 10.00 | 1.40 / 4.40 | 0.057 / 0.339 |
| Model vendor | 0.15 / 0.60 | 2.00 / 10.00 | 1.40 / 4.40 | 0.06 / 0.36 |
| Fireworks | 0.15 / 0.60 | 2.00 / 10.00 | 1.40 / 4.40 | - |
| Together | 0.24 / 0.96 | 2.00 / 10.00 | 1.26 / 3.96 | - |
| DeepInfra | 0.098 / 0.294 | 1.90 / 9.50 | 0.56 / 2.50 (4-bit) | 0.06 / 0.36 (4-bit) |
| Amazon Bedrock | - | 4.00 / 20.00 | 1.68 / 5.28 | - |
| Microsoft Azure | - | 2.30 / 11.50 | - | - |

- Novita's prices come from its own API. All others are OpenRouter's listing of each host's standard tier.
- "-" means OpenRouter does not list that host for that model. The host may still offer it directly.
- "4-bit" means the host runs a compressed version, which can lower quality. Compare like with like.

## Self-hosting sizes

| Model | Size | What it needs |
|---|---|---|
| Qwen4 35B A3B | 37 GB compressed (Ollama), 114 GB full | One data-centre GPU, such as an H200, in vLLM's recipe |
| DeepSeek V4.1 Flash | 510 GB | vLLM's recipe gives a 614 GB GPU memory minimum. It was also tested on four H200s with part of the model moved to normal memory |

## Suggested shortlist
1. **OpenRouter:** the quickest way to compare hosts, and a backup if Novita fails. It is not a backup *through* Novita, because Novita is not listed there for any of our four models.
2. **Bedrock or Foundry:** if company code needs a contract we already have. Pick the one the company uses.
3. **Qwen on our own machine:** if some code may never leave our network.

## To check before using any of them with company code
- The host's own data policy. We have read only DeepSeek's and OpenRouter's.
- Novita's location. OpenRouter's provider list gives its headquarters as China, which we have not confirmed with Novita.

## Sources, checked 2026-12-24
- Hosts and prices: `https://openrouter.ai/api/v1/models/<model>/endpoints`, https://api.novita.ai/openai/v1/models
- OpenRouter: https://openrouter.ai/docs/features/provider-routing, https://openrouter.ai/docs/features/privacy-and-logging, https://openrouter.ai/docs/faq, https://openrouter.ai/api/v1/providers
- Hugging Face: https://huggingface.co/docs/inference-providers/index, and each model's page for its live hosts
- Amazon Bedrock: https://docs.aws.amazon.com/bedrock/latest/userguide/model-cards.html
- Microsoft Foundry: https://learn.microsoft.com/en-us/azure/foundry/foundry-models/concepts/models-sold-directly-by-azure
- DeepSeek privacy policy: https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html
- Sizes: https://ollama.com/library/qwen4/tags, https://recipes.vllm.ai/Qwen/Qwen4-35B-A3B, https://recipes.vllm.ai/deepseek-ai/DeepSeek-V4.1-Flash-1214
