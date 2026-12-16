# Architecture — MeterCheck

MeterCheck is built around one strict engineering rule: **use an LLM only to translate messy plain English into structured numbers, and keep every dollar calculation, model tier filter, persistence write, and alert check 100% deterministic TypeScript.**

---

## 1. System Architecture Diagram

```mermaid
flowchart TD
    V["Visitor Browser (React + localStorage draft)"] -->|"1. Plain-English text <= 1,500 chars"| API_IN["POST /api/intake (Serverless)"]
    V -->|"Alternative A: Manual Studio / Presets"| ENGINE["Deterministic Cost Engine (TypeScript)"]
    V -->|"Alternative B: OpenAI / Anthropic CSV"| CSV["Client CSV Parser (src/lib/import/csv.ts)"]
    CSV --> ENGINE
    B["3rd-Party Blog (public/widget.js)"] -->|"iframe postMessage resize"| EMBED["GET /embed (Zero-LLM Quick Calculator)"]
    EMBED --> ENGINE

    API_IN -->|"IP burst 3/min + 12/hr"| RL[("Neon Postgres: ip_rate_limits")]
    API_IN -->|"Atomic reserve <= $4.50/day"| BUDGET[("Neon Postgres: llm_daily_usage")]
    API_IN -->|"8s timeout + fallback"| GEMINI["Gemini 3.5 Flash-Lite -> Hydrogen"]
    GEMINI -->|"JSON -> Zod IntakeOutputSchema"| REVIEW["Step 2 Human Review Gate (Inferred Badges)"]
    API_IN -.->|"Fail / Timeout / Cap Hit"| FALLBACK["Fallback to Manual Form"]
    REVIEW -->|"User edits & confirms"| ENGINE

    ENGINE -->|"Optional: Prompt <= 400 chars"| SPOT["POST /api/spot-check (3/hr IP cap)"]
    SPOT --> BUDGET

    V -->|"2. Save Report + Work Email"| API_REP["POST /api/reports (8/hr IP cap)"]
    API_REP -->|"Server re-computes math"| ENGINE
    API_REP -->|"Stores PII + workload_json + report_json"| DB[("Neon Postgres: reports")]
    API_REP -->|"Transactional HTML Email"| RESEND["Resend API (meterchec.me)"]

    RESEND -->|"Link"| SHARE["GET /r/[id] (Email/Company Stripped)"]
    DB -->|"toPublicReport() projection"| SHARE
    SHARE -->|"Dynamic 1200x630 PNG"| OG["GET /api/og?id=..."]

    CRON["Vercel Daily Cron (08:00 UTC)"] -->|"Bearer CRON_SECRET"| ALERT["GET/POST /api/alerts/recheck"]
    DB -->|"wants_price_alerts = TRUE"| ALERT
    ALERT -->|"Re-runs calculateCostReport + diff"| ENGINE
    ALERT -->|"Changed >= $1/mo"| RESEND
```

---

## 2. End-to-End Data Flow (Plain-English Input to Final Report)

1. **Client Draft Persistence (`src/components/MeterCheckWorkspace.tsx`):** Visitors start without login. All edits across Plain English, Manual Workload Lines, and CSV uploads persist in browser `localStorage` (`metercheck:workload-state:v1`), surviving refreshes without server session state.
2. **Plain-English Extraction (`POST /api/intake`):** Submitting plain English enforces schema bounds (`10–1,500` chars), per-IP burst (`3/min`) and hourly (`12/hr`) limits, and an atomic daily spend reservation in Neon Postgres. Gemini returns raw JSON validated by Zod (`IntakeOutputSchema`), verifying every `currentModelId` against `MODEL_BY_ID`.
3. **Human Review Gate (`needsReviewBeforeCalc`):** Extracted fields enter a mandatory review card rather than jumping straight to numbers. Every model alias mapping or estimated token count is flagged with an amber `Inferred` badge so users inspect assumptions before running calculations.
4. **Deterministic 5-Lever Cascade (`src/lib/cost-engine/engine.ts`):** When the user clicks **Confirm & Calculate Savings**, pure TypeScript evaluates **19 models across 6 providers** in strict non-double-counting order:
   1) Model downgrade (scoped per task type & quality tier) ->
   2) Prompt caching on the chosen model ->
   3) 24h async batch pricing (respecting non-stacking rules like Fireworks Flex/Spot) ->
   4) Complexity split routing to a safe smaller tier ->
   5) Meterline's flat **20% committed-capacity discount** on remaining self-serve spend.
5. **Lead Capture & Sanitized Public Share (`POST /api/reports` -> `/r/[id]`):** Saving a report never trusts client dollar numbers—`POST /api/reports` re-runs `calculateCostReport` on the server, stores PII + JSON snapshots in Neon Postgres, sends an HTML summary via Resend (`reports@meterchec.me`), and generates a public `/r/[id]` link + dynamic `/api/og` card where `toPublicReport()` strips email, company, role, and spend band.
6. **Price-Change Alert Loop (`/api/alerts/recheck`):** A daily Vercel Cron checks saved reports with `wants_price_alerts = TRUE`, runs `calculateCostReport` against current `catalog.ts` pricing, suppresses diffs under `$1/mo`, updates stored snapshots, and triggers Resend price-alert emails only when optimized spend or recommended models change.

---

## 3. Why We Chose This Stack

- **Frontend — Next.js 16 App Router + TypeScript + Tailwind CSS v4:** MeterCheck requires both rich interactive client state (live audit sliders, CSV parsing, inline chart updates, `/embed` `postMessage` resizing) and server-side dynamic rendering with dynamic OG image generation (`next/og` `ImageResponse`) for `/r/[id]` social previews. Keeping frontend React components, route handlers, and the shared TypeScript `cost-engine` in one strict Next.js repository prevents server/client pricing math drift. Alternatives like Vite + SPA would need a separate meta-tag SSR proxy for Twitter/X card previews.
- **Database — Neon Serverless Postgres (`@neondatabase/serverless`):** HTTP/fetch SQL runs inside stateless Vercel serverless functions without exhausting TCP connection pools under burst traffic, stores structured JSONB workloads alongside indexed numeric savings columns, and uses atomic single-query `UPDATE ... WHERE (spent_usd + $estimate) <= $cap` locking for the hard daily LLM spend guard.
- **Email & Validation — Resend + Zod + Vitest:** Verified domain DNS (`meterchec.me`) avoids Gmail spam filters, Zod enforces hard runtime contracts on untrusted LLM JSON and API inputs, and Vitest verifies cost-engine invariants and alert diffs in milliseconds on GitHub Actions.

---

## 4. How LLM Cost and Latency Are Kept Bounded

- **Strict Single-Purpose AI Scope:** Only two optional endpoints (`POST /api/intake` and `POST /api/spot-check`) call an LLM. Main calculations, CSV imports, `/r/[id]` rendering, `/embed`, and `/api/alerts/recheck` incur **$0 LLM cost**.
- **Hard Spend Ceiling (`< $5/day`):**
  - `LLM_DAILY_SPEND_CAP_USD` defaults to `$4.00/day` and is clamped in code at **`$4.50/day`** (`HARD_MAX_DAILY_SPEND_USD = 4.5`) alongside **`MAX_DAILY_LLM_CALLS = 400`**.
  - Before calling Gemini, `reserveGlobalDailyLlmBudget` atomically reserves worst-case cost (`$0.01` for intake, `$0.015` for spot-check) inside Neon's `llm_daily_usage` row for the current UTC date, then `reconcileGlobalDailyLlmBudget` credits back the unused margin once `usageMetadata` returns.
- **Input, Output & Rate-Limit Caps:**
  - Intake limits prompts to `1,500` chars, `1,600` max output tokens, `3 req/min` and `12 req/hr` per SHA-256-hashed IP.
  - Spot-check limits prompts to `400` chars, `900` output tokens per model, and `3 runs/hr` per IP.
- **Latency Bounds & Graceful Degradation:** `AbortController` enforces an **8-second timeout** on intake (`10s` on spot-check). Any timeout, upstream 503, schema error, or budget exhaustion returns a clean fallback so visitors seamlessly switch to the manual form or CSV uploader.

---

## 5. Scaling From Prototype to 10,000 Reports / Day (~7 reports/min avg, ~70/min peak)

At 10,000 saved reports/day (roughly 50,000–100,000 audits and OG fetches/day), five specific bottlenecks would break first:

1. **Runtime `ensureSchema` checks & single-query rate-limit writes:** Moving DDL out of `src/lib/db/schema.ts` into CI database migrations (Drizzle/SQL) eliminates cold-start metadata checks, and shifting `enforceScopedIpRateLimit` from Postgres `INSERT ON CONFLICT` rows to Upstash Redis sliding windows removes write contention on `ip_rate_limits`.
2. **Dynamic `/api/og` rendering under viral social shares:** Currently `GET /api/og?id=` queries Neon and rasterizes PNGs dynamically. Adding `Cache-Control: public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800` at the Vercel Edge CDN (or pre-uploading immutable PNGs to R2/S3 on save) cuts DB reads and compute spikes on Hacker News front-page surges by > 95%.
3. **Synchronous Resend email inside `POST /api/reports`:** Resend API latency (`200–700ms`) blocks HTTP responses and ties report creation to third-party uptime. Enqueuing report emails onto a durable background queue (Inngest or QStash) returns the `/r/[id]` URL in `< 80ms` with automatic retries.
4. **Sequential `/api/alerts/recheck` cron timeout:** Iterating linearly through 30,000+ alert-subscribed rows in a single serverless invocation hits execution timeouts. We would add partial indexes (`CREATE INDEX idx_reports_alerts ON reports (last_checked_at) WHERE wants_price_alerts = TRUE`), shard re-checks into paginated batches of 250 reports via queue workers, and run only when `pricing_version` changes.
5. **LLM intake latency & daily cap at higher traffic:** Replace single global `< $5/day` limits with deterministic regex pre-parsing for common patterns (`"40k requests on GPT-4"`), semantic hash caching in Redis for repeat example queries, and multi-provider key pooling.
