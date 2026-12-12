# Automated Test Suite

MeterCheck uses **Vitest** for fast, deterministic unit and validation testing. All tests run automatically in GitHub Actions (`.github/workflows/ci.yml`) on every push and pull request targeting `main`.

## How to Run Locally
```bash
npm test
```

For full verification (ESLint + TypeScript type-check + Vitest):
```bash
npm run lint && npm run typecheck && npm test
```

## Test Coverage Breakdown (13 tests across 2 files)

### 1. Deterministic Cost Engine (`src/lib/cost-engine/engine.test.ts` — 8 tests)
1. **Six-provider catalog completeness:** Verifies OpenAI, Anthropic, Google (Gemini), Mistral, DeepSeek, and Fireworks AI (hosted open-weight) each expose flagship, mid-tier, and smallest models.
2. **Unknown model error handling:** Verifies `UnknownModelError` is thrown cleanly when an unrecognized `currentModelId` is supplied.
3. **Baseline monthly spend math:** Verifies exact monthly spend calculation from published per-1M input and output token prices.
4. **Non-double-counting proof:** Verifies that when a flagship model downgrades first, prompt caching and 24h batch discounts apply strictly to the downgraded model's post-downgrade spend—never to the discarded model—and proves `sum(all 5 levers) + optimizedMonthlySpend === currentMonthlySpend`.
5. **Quality tier guardrails:** Confirms `must_stay_frontier` keeps Tier 1 models only, and `cheapest_that_works` excludes models marked `unsuitable` for complex tasks such as `agentic_multi_step`.
6. **Prompt caching minimums & unsupported models:** Confirms prefixes under the provider's minimum cacheable token length (`1,024` on OpenAI/Anthropic/Google/Mistral) and models without cache discounts (`ministral-3-3b`) return `$0` caching savings.
7. **Already-efficient threshold handling:** Confirms low-spend or already-optimized lines do not fabricate negative or phantom downgrade savings and classify accurately (`high_savings`, `moderate_savings`, `already_efficient`).
8. **Non-stacking batch/cache provider rules:** Confirms Fireworks AI's non-stacking Flex/Spot vs caching logic prevents overlapping discount claims.

### 2. Plain-English AI Intake Validation (`src/lib/intake/schema.test.ts` — 5 tests)
1. **Valid multi-line structured JSON:** Confirms valid multi-line LLM responses parse cleanly and retain `inferredFields` annotations.
2. **Markdown fence stripping:** Confirms responses wrapped in ```` ```json ... ``` ```` are unwrapped safely before validation.
3. **Malformed JSON fallback:** Confirms invalid JSON returns `{ ok: false, errorCode: "invalid_json" }` without throwing so the UI falls back to manual mode.
4. **Schema rejection on hallucinated models & bounds:** Confirms unknown `currentModelId`, negative `requestsPerMonth`, or `repeatedPrefixShare > 1` return `schema_mismatch`.
5. **Input length guardrail:** Confirms user prompts exceeding `1,500` characters are rejected before calling the LLM API.
