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

## Test Coverage Breakdown (36 tests across 11 files)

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

### 3. Intake Abuse Protection & Daily Spend Cap (`src/lib/intake/guardrails.test.ts` — 2 tests)
1. **Per-IP burst and hourly rate limiting:** Verifies burst (`3/min`) and hourly (`12/hr`) caps reject abusive traffic per IP without blocking other visitors.
2. **Hard daily spend cap (< $5/day):** Verifies `LLM_DAILY_SPEND_CAP_USD` clamps strictly below `$5/day`, blocks new calls once exhausted, reconciles actual cost, and resets on a new UTC day.

### 4. Intake API Route Behavior (`src/app/api/intake/route.test.ts` — 2 tests)
1. **AI-off manual fallback:** Confirms `POST /api/intake` returns HTTP `503` with `fallbackToManual: true` and `errorCode: "ai_unavailable"` when no LLM API key is configured.
2. **Invalid payload rejection:** Confirms short or malformed requests fail cleanly with HTTP `400`.

### 5. Public Report Privacy Projection (`src/lib/db/reports.test.ts` — 1 test)
1. **Private field stripping:** Confirms `toPublicReport` removes `email`, `companyName`, `role`, and `spendBand` so shared `/r/[id]` payloads only expose models, volumes, and savings.

### 6. Reports & Lead Capture API (`src/app/api/reports/route.test.ts` — 2 tests)
1. **Email validation:** Confirms `POST /api/reports` rejects malformed email addresses with HTTP `400`.
2. **Unconfigured database handling:** Confirms `POST /api/reports` returns HTTP `503` cleanly when `DATABASE_URL` is absent.

### 7. OpenAI & Anthropic Usage CSV Importer (`src/lib/import/csv.test.ts` — 4 tests)
1. **OpenAI multi-day CSV aggregation:** Verifies multi-day token aggregation, partial-month 30-day scaling, and cache-share computation.
2. **Anthropic Console CSV import:** Verifies combining uncached input + `cache_read_input_tokens` into total average input tokens and repeated prefix share.
3. **Legacy model mapping & inferred flags:** Maps legacy snapshots (`gpt-4o`, `claude-3-5-sonnet`) to current catalog IDs and tags `currentModelId` as inferred.
4. **Malformed CSV safety:** Rejects empty files or missing required columns cleanly without throwing.

### 8. Live Prompt Spot-Check API (`src/app/api/spot-check/route.test.ts` — 3 tests)
1. **Prompt length cap:** Rejects prompts exceeding `400` characters with HTTP `400`.
2. **Missing AI key handling:** Returns HTTP `503` cleanly when `GEMINI_API_KEY` is disabled.
3. **Per-IP hourly rate limit:** Enforces the `3/hour` per-IP limit (`429`) without blocking separate IPs.

### 9. Price-Change Alert Diff & Batch Recheck (`src/lib/alerts/recheck.test.ts` — 3 tests)
1. **Rounding-noise suppression:** Confirms `detectSavingsShift` suppresses alerts when optimized spend shifts by less than `$1.00/mo` and recommended models are unchanged.
2. **Shift & model-swap detection:** Verifies accurate `optimizedDeltaUsd`, `savingsDeltaUsd`, and changed-line summary detection when provider rates drop or recommended models change.
3. **Selective subscriber alerting & corrupt-row isolation:** Confirms `runPriceAlertRecheck` emails only subscribers whose savings shifted above threshold and safely skips rows with retired/unknown model IDs.

### 10. Price-Change Alerts Cron API (`src/app/api/alerts/recheck/route.test.ts` — 2 tests)
1. **Cron bearer authentication:** Rejects unauthorized `GET /api/alerts/recheck` calls with HTTP `401` when `CRON_SECRET` is configured.
2. **Unconfigured database handling:** Returns HTTP `503` cleanly when `DATABASE_URL` is absent.

### 11. Shared Gemini Fallback Client (`src/lib/llm/gemini.test.ts` — 4 tests)
1. **HTTP 503 fallback & thought-part filtering:** Confirms `callGeminiWithFallback` transparently retries onto secondary Flash-Lite endpoints on `503` and ignores internal `thought: true` response parts.
2. **Timeout retry & `thinkingBudget: 0` guard:** Verifies `AbortError` timeouts retry the next model in the chain and automatically apply `thinkingConfig: { thinkingBudget: 0 }` on non-lite reasoning models.
3. **Fail-fast auth handling:** Ensures `401`/`403` errors abort immediately without wasting fallback retries.
4. **Total budget cap:** Confirms retries halt cleanly once `totalBudgetMs` is exhausted.
