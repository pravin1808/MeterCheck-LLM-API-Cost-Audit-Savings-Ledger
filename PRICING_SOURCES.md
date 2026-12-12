# Pricing Sources

Every token rate in the MeterCheck deterministic cost engine is sourced from official provider pricing documentation and verified on **2026-12-12**. All dollar figures are in USD per **1 million (1M) tokens** unless otherwise noted.

## OpenAI
- `gpt-6.3-astra` (Flagship): input $8.00 / output $40.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-12
- `gpt-6.2-sol` (Mid-tier): input $2.00 / output $10.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-12
- `gpt-6-luna` (Smallest): input $0.10 / output $0.50 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-12
- Prompt caching: 30m write $10.00 / read $0.40 (`gpt-6.3-astra`), 30m write $2.50 / read $0.10 (`gpt-6.2-sol`), 30m write $0.125 / read $0.01 (`gpt-6-luna`) per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-12
- Batch API: 50% discount off standard input, cached input, and output rates (`gpt-6.3-astra` $4.00 / $20.00, `gpt-6.2-sol` $1.00 / $5.00, `gpt-6-luna` $0.05 / $0.25) — https://developers.openai.com/api/docs/pricing — checked 2026-12-12

## Anthropic
- `claude-fable-5-2` (Flagship Reasoning): input $8.00 / output $40.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-12
- `claude-opus-5-5` (Flagship Agentic/General): input $4.00 / output $20.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-12
- `claude-sonnet-5-5` (Mid-tier): input $2.00 / output $10.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-12
- `claude-haiku-5-5` (Smallest, <= 100K prompt tier): input $0.10 / output $0.50 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-12
- Prompt caching (5-minute TTL): write $10.00 / read $0.20 (`claude-fable-5-2`), write $5.00 / read $0.20 (`claude-opus-5-5`), write $2.50 / read $0.10 (`claude-sonnet-5-5`), write $0.125 / read $0.01 (`claude-haiku-5-5`) per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-12
- Batch API (`Message Batches`): 50% discount on input and output rates; stacks with prompt caching — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-12

## Google (Gemini)
- `gemini-4-carbon` (Flagship): input $4.00 / output $20.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing#gemini-4-carbon — checked 2026-12-12
- `gemini-4-hydrogen` (Mid-tier): input $1.50 / output $7.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing#gemini-4-hydrogen — checked 2026-12-12
- `gemini-3.5-flash-lite` (Smallest): input $0.30 / output $2.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing#gemini-3.5-flash-lite — checked 2026-12-12
- Context caching: implicit cache read $0.20 with $0 write fee (`gemini-4-carbon`), implicit cache read $0.075 with $0 write fee (`gemini-4-hydrogen`), cached read $0.03 (`gemini-3.5-flash-lite`; explicit storage $1.00/1M/hr omitted from per-request baseline unless explicit TTL is used) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-12
- Batch API: 50% discount (`gemini-4-carbon` $2.00 / $10.00, `gemini-4-hydrogen` $0.75 / $3.75, `gemini-3.5-flash-lite` $0.15 / $1.25) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-12

## Mistral
- `mistral-large-4` (Flagship): input $0.70 / output $2.10 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-12
- `mistral-small-4` (Mid-tier): input $0.15 / output $0.60 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-12
- `ministral-3-3b` (Smallest): input $0.10 / output $0.10 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-12
- Prompt caching: cached input $0.07 per 1M tokens on `mistral-large-4` (up to 90% input reduction per Mistral pricing FAQ; `mistral-small-4` and `ministral-3-3b` modeled conservatively with no cache discount) — https://mistral.ai/pricing — checked 2026-12-12
- Batch API: 50% discount off standard synchronous rates — https://mistral.ai/pricing — checked 2026-12-12

## DeepSeek
- `deepseek-v4-pro` (Flagship, Peak rate): input $1.32 (cache miss) / output $3.96 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-12
- `deepseek-flash` (Mid-tier, Thinking mode — `DeepSeek-V4.1-Flash-1017`, Peak rate): input $0.30 (cache miss) / output $1.20 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-12
- `deepseek-flash-fast` (Smallest / Non-thinking mode of `deepseek-flash`, Peak rate): input $0.30 (cache miss) / output $1.20 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-12
  - *Note:* DeepSeek retired legacy `deepseek-v4-flash` and `deepseek-v3` aliases and consolidated mid-tier (thinking) and fast/small (non-thinking) inference onto `deepseek-flash`. Using Peak rates as standard baseline avoids understating daytime production spend.
- Context caching (automatic prefix cache, Peak rate): cache hit $0.044 (`deepseek-v4-pro`) and $0.006 (`deepseek-flash`) per 1M tokens, with no cache write surcharge — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-12
- Batch / Off-Peak Scheduling Equivalent: 50% discount outside Peak UTC hours (01:00–04:00 & 06:00–10:00 UTC Mon–Fri) for workloads that can wait up to 24h (`deepseek-v4-pro` $0.66 / $1.98, `deepseek-flash` $0.15 / $0.60) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-12

## Fireworks AI (Hosted Open-Weight)
- `qwen-3.8-max` (Flagship open-weight): input $2.00 / output $6.00 per 1M tokens — https://fireworks.ai/pricing — checked 2026-12-12
- `glm-5.3-flash` (Mid-tier open-weight): input $0.15 / output $0.50 per 1M tokens — https://fireworks.ai/pricing — checked 2026-12-12
- `nemotron-3.5-lightning-30b` (Smallest open-weight, `NVIDIA Nemotron 3.5 Lightning 30B A3B`): input $0.05 / output $0.20 per 1M tokens — https://fireworks.ai/pricing — checked 2026-12-12
- Prompt caching: zero cache write fee; cached input $0.25 (`qwen-3.8-max`), $0.03 (`glm-5.3-flash`), $0.01 (`nemotron-3.5-lightning-30b`) per 1M tokens — https://fireworks.ai/pricing — checked 2026-12-12
- Async Flex / Spot Discount (24h/retry-tolerant equivalent): 50% off standard rates on `glm-5.3-flash` (listed Flex/Spot eligible on Fireworks; `qwen-3.8-max` and `nemotron-3.5-lightning-30b` modeled at 0% batch discount conservatively because they are not listed in Fireworks' Flex/Spot table) — https://fireworks.ai/pricing — checked 2026-12-12
