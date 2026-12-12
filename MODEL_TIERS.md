# Model Quality Tiers

MeterCheck classifies each model **per task type** rather than assigning a single global "quality score." A small model that performs reliably on structured classification often breaks silently on multi-step agentic tool calling.

## Quality Requirement Mapping
- **"Must stay frontier"** (`must_stay_frontier`) → Eligible: **Tier 1 (`frontier`)** only
- **"Good enough is fine"** (`good_enough`) → Eligible: **Tier 1 (`frontier`)** and **Tier 2 (`strong`)**
- **"Cheapest that works"** (`cheapest_that_works`) → Eligible: **Tier 1 (`frontier`)**, **Tier 2 (`strong`)**, and **Tier 3 (`economy`)**; **Tier 4 (`unsuitable`)** is excluded so we never recommend a model known to fail the task

---

## Tier Matrix by Task Type

| Model (Provider) | Chat | Classification / Extraction | Summarisation | Code Generation | RAG / Q&A | Agentic / Multi-Step |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `gpt-6.3-astra` (OpenAI) | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` |
| `gpt-6.2-sol` (OpenAI) | `frontier` | `frontier` | `frontier` | `strong` | `frontier` | `strong` |
| `gpt-6-luna` (OpenAI) | `economy` | `economy` | `economy` | `economy` | `economy` | `unsuitable` |
| `claude-fable-5-2` (Anthropic) | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` |
| `claude-opus-5-5` (Anthropic) | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` |
| `claude-sonnet-5-5` (Anthropic) | `frontier` | `frontier` | `frontier` | `strong` | `frontier` | `strong` |
| `claude-haiku-5-5` (Anthropic) | `economy` | `economy` | `economy` | `economy` | `economy` | `unsuitable` |
| `gemini-4-carbon` (Google) | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` |
| `gemini-4-hydrogen` (Google) | `strong` | `frontier` | `frontier` | `strong` | `frontier` | `strong` |
| `gemini-3.5-flash-lite` (Google) | `economy` | `economy` | `economy` | `unsuitable` | `economy` | `unsuitable` |
| `mistral-large-4` (Mistral) | `strong` | `frontier` | `frontier` | `strong` | `strong` | `strong` |
| `mistral-small-4` (Mistral) | `economy` | `economy` | `economy` | `economy` | `economy` | `unsuitable` |
| `ministral-3-3b` (Mistral) | `economy` | `economy` | `economy` | `unsuitable` | `unsuitable` | `unsuitable` |
| `deepseek-v4-pro` (DeepSeek) | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `strong` |
| `deepseek-flash` (DeepSeek, Thinking) | `strong` | `frontier` | `frontier` | `strong` | `strong` | `strong` |
| `deepseek-flash-fast` (DeepSeek, Non-thinking) | `economy` | `economy` | `economy` | `economy` | `economy` | `unsuitable` |
| `qwen-3.8-max` (Fireworks) | `strong` | `frontier` | `frontier` | `strong` | `strong` | `strong` |
| `glm-5.3-flash` (Fireworks) | `economy` | `economy` | `economy` | `economy` | `economy` | `unsuitable` |
| `nemotron-3.5-lightning-30b` (Fireworks) | `economy` | `economy` | `unsuitable` | `unsuitable` | `unsuitable` | `unsuitable` |

---

## Sources Backing Tier Placements

1. **Frontier & Reasoning Rankings (OpenAI, Anthropic, Google, DeepSeek):**
   - **LiveBench 2.0** (https://livebench.ai) — Tracks contamination-free reasoning, coding, and agentic browser/workflow scores across Gemini 4, Claude Fable 5.2 / Opus 5.5, GPT-6 Astra, and DeepSeek V4.1-Flash.
   - **Artificial Analysis Intelligence Index** (https://artificialanalysis.ai) — Benchmarks intelligence-vs-cost-and-speed across Claude 5.5, GPT-6.3 Astra, GPT-6.2 Sol, and Gemini 4.
   - **LMArena / Chatbot Arena** (https://lmarena.ai) — Blind human preference rankings for chat, coding, and agent tool use.
2. **Provider Capability & Intended Workload Documentation:**
   - **OpenAI Pricing & Model Docs** (`gpt-6.3-astra` flagship reasoning/coding, `gpt-6.2-sol` everyday coding/agent work, `gpt-6-luna` high-volume efficiency): https://developers.openai.com/api/docs/pricing
   - **Anthropic Claude Platform Docs** (`claude-fable-5-2` demanding reasoning/long-horizon, `claude-opus-5-5` long-running agentic coding, `claude-sonnet-5-5` balanced everyday agents, `claude-haiku-5-5` classification, extraction, routing): https://platform.claude.com/docs/en/about-claude/pricing
   - **Google Gemini Docs** (`gemini-4-carbon` complex software engineering & autonomous agents, `gemini-4-hydrogen` everyday coding & agentic speed, `gemini-3.5-flash-lite` high-volume translation & simple data processing): https://ai.google.dev/gemini-api/docs/pricing
   - **Mistral Model Overview** (`mistral-large-4-0` 1.05T/52B MoE hybrid reasoning, `mistral-small-2603` 119B/6.5B MoE generalist/coding, `ministral-3b-2512` 3B edge distillation): https://docs.mistral.ai/getting-started/models/models_overview/
   - **DeepSeek API Docs** (`DeepSeek-V4-Pro-0813` flagship reasoning/coding; `DeepSeek-V4.1-Flash-1017` supporting both thinking and non-thinking fast execution): https://api-docs.deepseek.com/quick_start/pricing
   - **Fireworks AI Pricing & Models** (`Qwen 3.8 Max`, `GLM 5.3 Flash`, `NVIDIA Nemotron 3.5 Lightning 30B A3B`): https://fireworks.ai/pricing

---

## Where Engineering Judgment Was Applied

1. **Separating `agentic_multi_step` from `classification_extraction`:**
   Tiny models (`ministral-3-3b`, `nemotron-3.5-lightning-30b`) and ultra-light non-thinking endpoints (`gpt-6-luna`, `claude-haiku-5-5`, `gemini-3.5-flash-lite`, `mistral-small-4`, `deepseek-flash-fast`) are marked `unsuitable` for `agentic_multi_step`. Even when a founder selects *"cheapest that works"*, silent JSON/tool-call failures across 6+ agent steps cost more in retries and broken workflows than they save in token fees.
2. **Allowing mid-tier models (`gpt-6.2-sol`, `claude-sonnet-5-5`, `gemini-4-hydrogen`) as `frontier` for bounded tasks:**
   For `classification_extraction`, `summarisation`, and `rag_qa`, top mid-tier models match flagship accuracy within ~1–2% on grounded context, while saving 60–75% per token. Only `code_generation` and `agentic_multi_step` strictly reserve `frontier` for flagship reasoning models (`gpt-6.3-astra`, `claude-opus-5-5`, `claude-fable-5-2`, `gemini-4-carbon`, `deepseek-v4-pro`).
3. **Conservative `unsuitable` guardrails on 3B / sub-30B-active open models:**
   `ministral-3-3b` (3B dense) is capped to `chat`, `classification_extraction`, and `summarisation` (`unsuitable` for RAG grounding and code generation), and `nemotron-3.5-lightning-30b` (30B MoE with 3B active) is scoped to `chat` and `classification_extraction` so MeterCheck never recommends a model that hallucinates on long grounded synthesis.
4. **Consolidating DeepSeek's `deepseek-flash` dual modes:**
   DeepSeek consolidated mid-tier and fast API endpoints onto `DeepSeek-V4.1-Flash-1017`. We model `deepseek-flash` (Thinking mode) as `strong` across coding/agentic tasks and `deepseek-flash-fast` (Non-thinking mode) as `economy` for simple high-volume workloads, transparently noting they share the same official per-token price.
