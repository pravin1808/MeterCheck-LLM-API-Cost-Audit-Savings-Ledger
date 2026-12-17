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

## Day 4 — 2026-12-15
**Hours worked:** 0
**Shipped today:** None (took the day off; no commits landed on 2026-12-15).
**Learned:** Taking an unscheduled day off compresses the remaining catch-up window before the Dec 17 deadline and leaves zero buffer on the 5-distinct-commit-days requirement.
**Stuck on:** Balancing schedule availability and lining up 3 real user conversations.
**Tomorrow:** Execute Day 4's technical and documentation backlog cleanly (`/r/[id]` polish, Price-Change Alerts + cron, Embeddable `<script>` widget + `/embed`, `UNIT_ECONOMICS.md`, `ARCHITECTURE.md`).

## Day 5 — 2026-12-16
**Hours worked:** 3.5
**Shipped today:**
- Polished `/r/[id]` public snapshot framing (`PublicReportActions` copy/print controls, zero-PII header badge, `<h1>` hierarchy, print-ready CSS rules in `globals.css`) and surfaced `EmbedSnippetBox` cleanly on both `/` and `/r/[id]`.
- Implemented Bonus #3: Price-Change Alerts (`src/lib/alerts/diff.ts`, `src/lib/alerts/recheck.ts`, `GET/POST /api/alerts/recheck`, daily Vercel cron at `08:00 UTC` in `vercel.json`, `sendPriceAlertEmail` in `src/lib/email/resend.ts`, recheck tracking columns in `schema.ts`, and 5 new tests bringing the suite to 32 passing tests).
- Implemented Bonus #4: Embeddable `<script>` widget (`public/widget.js` with cross-origin `postMessage` auto-resize, `/embed` compact zero-LLM calculator, and framing/CORS headers in `next.config.ts`).
- Wrote `ARCHITECTURE.md` (Mermaid diagram, end-to-end data flow, stack rationale, `< $5/day` LLM cost/latency bounds, and 10k reports/day scaling plan), `UNIT_ECONOMICS.md` (533 words: LTV, channel CAC, funnel break-even math, and `$1M ARR` 18-month path), and Bonus #5 `LAUNCH_POST.md` (Show HN post + X launch thread).
- Ran Mobile Lighthouse on `https://metercheck-eta.vercel.app/` (pre-update: Performance 92, Accessibility 100, Best Practices 96, SEO 100) and caught a `/favicon.ico` 404 console error, `role="tablist"` buttons lacking `role="tabpanel"`, an outer `role="img"` wrapping HTML text in `LeverBreakdownChart.tsx`, and missing `<h1>` tags on `/r/[id]` and `/embed`. Added `src/app/icon.svg`, switched mode tabs to `role="group"` + `aria-pressed`, darkened `#64748B` labels/placeholders to `#475569`, and added `<h1>` headings—reaching **98 Performance / 100 Accessibility / 100 Best Practices / 100 SEO** on `/` and **99 / 100 / 100 / 100** on `/embed` in headless Mobile Lighthouse.
- Upgraded UI typography from `IBM Plex Sans` / `IBM Plex Mono` to **Geist** & **Geist Mono** (`src/app/layout.tsx`, `globals.css`) and converted buttons, headings, badges, KPI cards (`tabular-nums`), tables, and footer chrome from retro monospace to crisp `Geist` sans while keeping `Geist Mono` strictly for code snippets, hashes, and character counters.
- Diagnosed intermittent `/api/intake` `503`/timeout failures and `/api/spot-check` 10s timeouts on `gemini-4-hydrogen` (heavy default thinking > 15s), extracted `src/lib/llm/gemini.ts` (`callGeminiWithFallback`), switched intake/spot-check fallbacks to verified 1.0s–3.6s endpoints (`gemini-3.5-flash-lite`, `gemini-flash-lite-latest`, `gemini-3.6-flash`, `gemini-3.5-flash` with `thinkingBudget: 0`), enforced hard `totalBudgetMs` bounds alongside `maxDuration = 30`, and added 4 fallback unit tests (`36` total tests passing).
**Learned:** Separating pure savings-diff math (`detectSavingsShift`) from Postgres and Resend side effects keeps threshold suppression and retired-model safety deterministic to test, and adding `src/app/icon.svg` eliminates Chromium's default `/favicon.ico` 404 that quietly docks 4 points from Best Practices.
**Stuck on:** Conducting and recording the 3 real user conversations for `CUSTOMER_CONVERSATIONS.md` outside the IDE (must remain 100% genuine, never synthetic).
**Tomorrow:** Record real user interviews and ship 1 feedback-driven tweak (`CUSTOMER_CONVERSATIONS.md`), capture 3+ live screenshots and demo video, write `RETRO.md`, rotate any previously pasted local credentials, verify live Mobile Lighthouse on updated prod, and finalize `README.md` before submission.

## Day 6 — 2026-12-17
**Hours worked:** 1.5
**Shipped today:**
- Verified live Vercel production deployment across `/`, `/embed`, `/widget.js`, `/icon.svg`, and `/api/og` (`HTTP 200` on all 5 routes) and ran live Mobile Lighthouse audits scoring **94 Performance / 100 Accessibility / 100 Best Practices / 100 SEO** on `/` and **87 / 100 / 100 / 100** on `/embed`.
- Captured 4 crisp live screenshots (`docs/screenshots/01-audit-studio-desktop.png` through `04-mobile-responsive.png`) across desktop, waterfall/Top-3 table, `/embed`, and `390px` mobile views.
- Fixed a visual flex-wrapping micro-bug caught during screenshot inspection in `ResultsLedger.tsx` so each per-line card keeps its `Line Savings` pill flush top-right on desktop (`sm:flex-row`) with non-wrapping numeric columns.
- Wrote `RETRO.md` answering all 5 retrospective prompts (164–198 words per section, grounded in verified bug diagnostics and prompt evolution), connected custom domain `www.meterchec.me` to Vercel (`HTTP 200` over HTTPS), and finalized `README.md` with live metrics, 4 screenshots, demo walkthrough video link, and updated documentation links.
**Learned:** Visually inspecting real screenshots caught a `flex-wrap` layout wrap in `ResultsLedger.tsx` (`Line Savings` dropping below the model description) that unit tests and Lighthouse never catch.
**Stuck on:** Could not schedule and complete the 3 live developer/founder customer interviews before submission (marked honestly as "I didn't get to it" rather than fabricating notes).
**Tomorrow:** Final submission completed before 11:59 PM IST (12.5 logged hours across 6 days, 5 distinct git commit dates).
