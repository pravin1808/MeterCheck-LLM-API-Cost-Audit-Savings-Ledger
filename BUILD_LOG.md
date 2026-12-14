# Build Log

## Day 1 — 2026-12-12
**Hours worked:** 3.5
**Shipped today:**
- Claimed free student domain `meterchec.me` via Namecheap Education (`nc.me`) for transactional email and deployment.
- Scaffolded Next.js 16 + TypeScript + Tailwind CSS + Vitest + GitHub Actions CI on `main`.
- Verified Dec 2026 official pricing and capability tiers across OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and Fireworks AI (`PRICING_SOURCES.md`, `MODEL_TIERS.md`).
- Built deterministic cost engine (`src/lib/cost-engine/`) enforcing non-overlapping sequential levers (`Downgrade -> Caching -> Batch -> Routing -> Meterline 20%`) and 8 unit tests.
- Built `/api/intake` with Gemini/Groq JSON extraction, strict Zod validation, per-IP rate limiting, hard `< $5/day` budget cap, and 9 intake/guardrail/route tests (17 total passing tests).
- Built the non-glossy Engineering Ledger UI (`MeterCheckWorkspace`, `ResultsLedger`, `LeverBreakdownChart`) with localStorage persistence, inferred-field review before calculating, live baseline cost badges, quick scenario/token presets, proportional waterfall strip, full verified pricing ledger table, and custom SVG charts.
- Added `README.md` with Quick Start, env var table, and 5 engineering trade-offs.
- Connected Neon Postgres (`@neondatabase/serverless`) with tables `reports`, `llm_daily_usage`, and `ip_rate_limits`; built `POST /api/reports`, Resend email sender (`src/lib/email/resend.ts`), privacy-stripped public `/r/[id]` route, dynamic `next/og` social image (`/api/og`), and `SaveReportPanel` UI (20 passing tests).
**Learned:** DeepSeek consolidated legacy models onto `deepseek-v4-pro` and `deepseek-flash` (thinking/non-thinking) with a 64-token cache minimum rather than 1,024 tokens, which changed one caching test assumption until verified against official docs. Live Gemini testing showed `gemini-2.5-flash` returns 404 for new keys (`gemini-3.5-flash-lite` succeeds), `gemini-4-hydrogen` consumes ~600 thinking tokens before emitting JSON (so `MAX_OUTPUT_TOKENS` needed bumping to 1,600), and new `AQ.` Gemini auth keys work cleanest via `x-goog-api-key` with a 503 fallback to `gemini-4-hydrogen`.
**Stuck on:** Initial domain verification attempts stalled briefly before `nc.me` resolved cleanly; still need Resend API key + DNS records for `meterchec.me`, Vercel deployment, and 3 real LLM-user interviews.
**Tomorrow:** Add Resend key, connect `meterchec.me` DNS, deploy to Vercel, test live email/OG/Lighthouse mobile scores, and run customer interviews.

## Day 2 — 2026-12-13
**Hours worked:** 2.0
**Shipped today:**
- Redesigned the homepage into a modern, compact 2-column Audit Studio (`MeterCheckWorkspace`, `PricingCatalogSection`, `FaqSection`, `ResultsLedger`, `LeverBreakdownChart`) with segmented input tabs (`Plain English` | `Manual` | `Import CSV`), collapsible line cards, an above-the-fold sample preview, provider-filtered pricing reference, and a 5-question FAQ.
- Built Bonus #2: OpenAI and Anthropic console usage CSV importer (`src/lib/import/csv.ts`) with 1-click sample CSV loaders, 30-day run-rate scaling, and 4 unit tests (24 total passing tests).
- Wrote `LANDING_COPY.md` (<=10-word hero, <=25-word subheadline, mocked social proof, 5 FAQs) and aligned page copy.
**Learned:** Stacking full open fieldsets vertically hid the value proposition on first load; switching to a 2-column studio with an instant sample audit preview on the right and collapsible manual line rows makes the tool understandable in seconds without adding glossy AI visuals.
**Stuck on:** Waiting on replies from developers/founders to schedule the 3 real LLM-user interviews.
**Tomorrow:** Implement Bonus #1 (Live Prompt Spot-Check with tight per-IP & spend limits), refine mobile/results density, write `GTM.md` and `METRICS.md`, and run Customer Interview #1.

## Day 3 — 2026-12-14
**Hours worked:** 2.0
**Shipped today:**
- Built Bonus #1: Live Prompt Spot-Check (`POST /api/spot-check`, `src/lib/spot-check/runner.ts`, `LiveSpotCheckPanel.tsx`) comparing live `Gemini 4 Hydrogen` vs `Gemini 3.5 Flash-Lite` responses side-by-side with latency/cost readouts, 400-char prompt limit, `3/hour` per-IP limit, shared `< $5/day` Neon budget reservation, and 3 unit tests (27 total passing tests).
- Polished mobile responsiveness and results density in `ResultsLedger.tsx` (stacked mobile Top-3 model cards eliminating horizontal table overflow at 375px, 2-column lever chip grid).
- Wrote `GTM.md` (536 words) and `METRICS.md` (401 words) defining target CTO persona, zero-budget 100-user plan, Meterline-unique gateway benchmark moat, North Star metric, and pivot thresholds.
**Learned:** Separating mobile Top-3 model cards from the desktop comparison table removes cramped horizontal scrolling on narrow viewports while keeping desktop comparison dense.
**Stuck on:** Scheduling and completing all 3 real user interviews with LLM-paying engineers/founders.
**Tomorrow:** Implement Bonus #3 (Price-Change Alerts + cron endpoint) and Bonus #4 (Embeddable `<script>` widget + `/embed`), polish `/r/[id]`, write `UNIT_ECONOMICS.md` + `ARCHITECTURE.md`, and complete customer interviews.
