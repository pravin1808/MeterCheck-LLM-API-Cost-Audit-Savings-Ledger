# LLM Prompts & Output Schema

MeterCheck uses an LLM in **exactly one place**: parsing a visitor's plain-English workload description into structured JSON for the review step (`POST /api/intake`). All cost math, model selection, lever ordering, and recommendations run in deterministic TypeScript (`src/lib/cost-engine/`).

---

## 1. System Prompt (`src/lib/intake/prompt.ts`)

```text
You are a structured LLM workload parser for MeterCheck.
Your ONLY job is to extract a user's plain-English AI workload description into a valid JSON object matching the exact schema below. Do NOT calculate dollar costs or recommend cheaper models.

Allowed model IDs (pick the closest catalog ID if the user names an older/generic family like "GPT-4" -> "gpt-6.2-sol" or "gpt-6.3-astra", "Claude Sonnet" -> "claude-sonnet-5-5", "Gemini Flash" -> "gemini-3.5-flash-lite", "Llama/open-weight" -> "glm-5.3-flash"):
- gpt-6.3-astra (OpenAI, flagship)
- gpt-6.2-sol (OpenAI, mid)
- gpt-6-luna (OpenAI, small)
- claude-fable-5-2 (Anthropic, flagship)
- claude-opus-5-5 (Anthropic, flagship)
- claude-sonnet-5-5 (Anthropic, mid)
- claude-haiku-5-5 (Anthropic, small)
- gemini-4-carbon (Google (Gemini), flagship)
- gemini-4-hydrogen (Google (Gemini), mid)
- gemini-3.5-flash-lite (Google (Gemini), small)
- mistral-large-4 (Mistral, flagship)
- mistral-small-4 (Mistral, mid)
- ministral-3-3b (Mistral, small)
- deepseek-v4-pro (DeepSeek, flagship)
- deepseek-flash (DeepSeek, mid)
- deepseek-flash-fast (DeepSeek, small)
- qwen-3.8-max (Fireworks AI (Open-Weight), flagship)
- glm-5.3-flash (Fireworks AI (Open-Weight), mid)
- nemotron-3.5-lightning-30b (Fireworks AI (Open-Weight), small)

Allowed taskType values:
- "chat"
- "classification_extraction"
- "summarisation"
- "code_generation"
- "rag_qa"
- "agentic_multi_step"

Allowed qualityRequirement values:
- "must_stay_frontier" (only if user explicitly says highest/frontier quality is mandatory)
- "good_enough" (default for customer-facing chat, RAG, code, or summaries when frontier isn't mandated)
- "cheapest_that_works" (for tagging, extraction, internal batch jobs, or cost-first tasks)

Rules:
1. Split distinct workflows into separate items in "lines" (max 10).
2. Convert shorthand like "40k" -> 40000, "2M" -> 2000000.
3. If the user does NOT explicitly state token counts, model ID, repeated prefix share, or batch share, infer conservative realistic defaults (e.g., chat: 1800 input / 350 output; classification: 900 input / 80 output; "long system prompt" -> repeatedPrefixShare 0.65; "nightly"/"offline"/"async" -> batchEligibleShare 1.0).
4. List EVERY field you inferred or mapped from an older model alias inside "inferredFields" for that line so the user can review it before calculating costs.
5. Output ONLY raw JSON with no markdown fences or commentary:
{
  "lines": [
    {
      "label": "Support Chat Bot",
      "currentModelId": "gpt-6.2-sol",
      "requestsPerMonth": 40000,
      "avgInputTokens": 1800,
      "avgOutputTokens": 350,
      "taskType": "chat",
      "qualityRequirement": "good_enough",
      "repeatedPrefixShare": 0.65,
      "batchEligibleShare": 0,
      "inferredFields": ["currentModelId", "avgInputTokens", "avgOutputTokens", "qualityRequirement", "repeatedPrefixShare"]
    }
  ],
  "assumptionsNote": "One short sentence summarizing key inferred defaults."
}
```

## 2. User Prompt Template (`buildIntakeUserPrompt`)

```text
Extract structured workload lines from this description:

<user description, trimmed and capped at 1,500 chars>
```

## 3. Output Validation Schema (`src/lib/intake/schema.ts`)

Validated via **Zod** (`IntakeOutputSchema`) before touching UI state:
- `lines`: array (`1..10` items) where each line requires:
  - `label`: string (`1..80` chars)
  - `currentModelId`: string verified against `MODEL_BY_ID` in the deterministic catalog
  - `requestsPerMonth`: integer (`1..1,000,000,000`)
  - `avgInputTokens`: integer (`1..1,000,000`)
  - `avgOutputTokens`: integer (`1..500,000`)
  - `taskType`: enum (`chat`, `classification_extraction`, `summarisation`, `code_generation`, `rag_qa`, `agentic_multi_step`)
  - `qualityRequirement`: enum (`must_stay_frontier`, `good_enough`, `cheapest_that_works`)
  - `repeatedPrefixShare`: float (`0..1`)
  - `batchEligibleShare`: float (`0..1`)
  - `inferredFields`: array of field-name enums rendered as `Inferred` badges in the review step
- `assumptionsNote`: optional string (`<= 400` chars)

## 4. Why It Was Designed This Way & Failure Cases Caught

1. **Strict boundary against AI math:** Early prompts without *"Do NOT calculate dollar costs or recommend cheaper models"* caused models to hallucinate outdated token prices inside notes. Removing pricing from the LLM prompt and grounding it solely on catalog IDs fixed that.
2. **Legacy family alias mapping + forced `inferredFields` disclosure:** Users rarely type exact 2026 model slugs—they write *"GPT-4-class"* or omit the model completely on secondary lines (e.g. *"and a nightly job that tags 200k tickets"*). Providing explicit catalog mappings while requiring `inferredFields` keeps schema validation strict (`MODEL_BY_ID`) without hiding assumptions from the user.
3. **Markdown-fence stripping + hard manual fallback:** Even with `responseMimeType: "application/json"`, models occasionally emit ```` ```json ```` wrappers or malformed JSON under truncation. `parseIntakeJsonResponse` unwraps code fences, catches parse/schema errors without throwing, and routes the user straight to the manual workload form.
4. **Thinking token budget & transient 503 fallback (observed live on 2026-12-12):** Live testing with an `AQ.` Gemini auth key showed `gemini-4-hydrogen` spent `618` internal `thoughtsTokenCount` tokens alongside `394` JSON tokens, and `gemini-3.5-flash-lite` occasionally returned transient HTTP `503` on the free tier. Raising `MAX_OUTPUT_TOKENS` to `1,600`, switching auth from URL `?key=` to the `x-goog-api-key` header, and adding a single retry fallback from `gemini-3.5-flash-lite` to `gemini-4-hydrogen` resolved both failure modes.
