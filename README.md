# MeterCheck — LLM API Cost Audit & Savings Ledger

**MeterCheck** is a zero-login web calculator built for **Meterline** (fictional assignment company) that helps startup founders and engineering leads audit their monthly LLM API spend in under a minute. Visitors describe their AI workloads in plain English or fill out a multi-line form, and receive a verifiable, non-double-counted savings breakdown across model tiers, prompt caching, 24-hour batching, complexity routing, and Meterline's committed-use capacity.

- **Repository:** https://github.com/pravin1808/MeterCheck-LLM-API-Cost-Audit-Savings-Ledger
- **Live Deployed URL:** https://www.meterchec.me/ (Vercel URL: https://metercheck-eta.vercel.app/ · sending domain: `meterchec.me`)
- **Demo Walkthrough Video:** https://drive.google.com/file/d/1Q-DA6DSgiM4dyo9QNt4_8TPkI71DVBXF/view?usp=sharing

---

## Screenshots & Demo Video

- **Live Deployed App:** https://www.meterchec.me/ (alias: https://metercheck-eta.vercel.app/)
- **Demo Video (Silent Walkthrough, 1m 20s):** [Watch on Google Drive](https://drive.google.com/file/d/1Q-DA6DSgiM4dyo9QNt4_8TPkI71DVBXF/view?usp=sharing)
- **Verified Live Mobile Lighthouse (`2026-12-17`):** Performance **94** · Accessibility **100** · Best Practices **100** · SEO **100**

### 1. Desktop Audit Studio & Cost Ledger
![Desktop Audit Studio and Cost Ledger](docs/screenshots/01-audit-studio-desktop.png)

### 2. Spend Waterfall & Top-3 Model Comparison
![Spend Waterfall and Top 3 Model Comparison](docs/screenshots/02-waterfall-and-top3.png)

### 3. Embeddable Blogger Calculator Widget (`/embed` & `/widget.js`)
![Embeddable MeterCheck Widget](docs/screenshots/03-embed-widget.png)

### 4. Mobile Responsive View (`390px` Viewport)
![Mobile Responsive Audit Studio](docs/screenshots/04-mobile-responsive.png)

---

## Quick Start

### 1. Install & Run Locally
```bash
git clone https://github.com/pravin1808/MeterCheck-LLM-API-Cost-Audit-Savings-Ledger.git
cd MeterCheck-LLM-API-Cost-Audit-Savings-Ledger
npm install
cp .env.example .env.local
npm run dev
```
Open `http://localhost:3000`. The deterministic calculator, sample presets, and manual multi-line form work immediately even without API keys configured; when `GEMINI_API_KEY` and `GROQ_API_KEY` are omitted, `/api/intake` falls back cleanly to the manual form.

### 2. Run Lint, Type-Check & Tests
```bash
npm run lint
npm run typecheck
npm test
npm run build
```

### 3. Environment Variables
| Variable | Required? | Purpose |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Optional (AI intake) | Google AI Studio key for plain-English workload extraction (`gemini-3.5-flash-lite`) |
| `GROQ_API_KEY` | Optional (fallback) | Groq API fallback for plain-English intake (`openai/gpt-oss-20b`) |
| `LLM_DAILY_SPEND_CAP_USD` | Optional (default `4.00`) | Daily USD ceiling for the intake endpoint; clamped in code to `<= 4.50` (`< $5/day`) |
| `DATABASE_URL` | Required (DB) | Neon / Postgres connection string for saved reports, leads, and global rate/spend caps |
| `RESEND_API_KEY` | Required (Email) | Resend API key for transactional report emails & price-change alerts |
| `EMAIL_FROM` | Required (Email) | Verified sender address (e.g. `reports@meterchec.me`) |
| `NEXT_PUBLIC_APP_URL` | Required (Prod) | Canonical deployment URL used in report links and Open Graph tags |
| `CRON_SECRET` | Optional | Bearer secret authenticating scheduled `GET`/`POST /api/alerts/recheck` cron calls |

### 4. Deploy (Vercel)
1. Import the GitHub repository into **Vercel**.
2. Add the environment variables above in **Project Settings → Environment Variables**.
3. Deploy from `main` (and attach your custom domain DNS records if using `meterchec.me`).

---

## Decisions (5 Key Trade-Offs)

1. **Sequential lever cascade instead of independent percentage discounts**
   - *Choice:* Compute levers strictly in order (`Model Downgrade → Prompt Caching → 24h Batch → Complexity Routing → Meterline 20%`).
   - *Why:* Calculating prompt caching savings on a flagship model you just recommended replacing inflates headline savings with phantom dollars. Sequential subtraction guarantees `sum(all 5 levers) + optimizedSpend === currentSpend`.

2. **Deterministic TypeScript cost engine; LLM strictly isolated to plain-English intake**
   - *Choice:* An LLM is called only on `/api/intake` to parse unstructured text into Zod-validated JSON, followed by a mandatory user review step before calculating.
   - *Why:* Engineers auditing API bills do not trust black-box AI arithmetic. Keeping pricing and recommendations deterministic ensures repeatable outputs, traceable URLs (`PRICING_SOURCES.md`), and full functionality even when AI keys are turned off or capped.

3. **Flat "Engineering Ledger" light-first UI with pure SVG charts instead of template/charting libraries**
   - *Choice:* Clean `#F8FAFC` canvas, `1px` hairline borders, **Geist** sans typography with `tabular-nums` (reserving **Geist Mono** strictly for code blocks, hashes, and counters), and inline SVG bars rather than dark-mode gradients or heavy chart packages.
   - *Why:* Financial and infrastructure buyers respond to dense, scannable ledgers they can verify and screenshot—and avoiding heavyweight chart bundles keeps Mobile Lighthouse performance fast.

4. **Pre-call worst-case budget reservation (`<= $4.50/day`) instead of post-call spend checks**
   - *Choice:* Reserve worst-case estimated call cost (`$0.01`) *before* calling Gemini/Groq and reconcile actual token cost afterward, combined with per-IP burst/hourly limits (`3/min`, `12/hr`) and a `1,500`-character input cap.
   - *Why:* Checking spend only after a response finishes leaves a race condition under concurrent traffic that could push spend past the `$5/day` safety limit.

5. **Task-specific `unsuitable` guardrails and DeepSeek Peak baseline pricing**
   - *Choice:* Exclude tiny 3B/sub-30B models (`ministral-3-3b`, `nemotron-3.5-lightning-30b`) from `agentic_multi_step` and `code_generation` even under *"cheapest that works"*, and treat DeepSeek's Peak rates as the baseline (modeling Off-Peak as the 24h async lever).
   - *Why:* Recommending an unreliable model for multi-step tool calling trades away real production reliability for misleading savings, and assuming off-peak pricing as the baseline would understate daytime interactive API bills.

---

## Key Documentation
- [ARCHITECTURE.md](./ARCHITECTURE.md) — System Mermaid diagram, data flow, cost/latency caps, and 10k/day scaling plan
- [PRICING_SOURCES.md](./PRICING_SOURCES.md) — Official pricing URLs and rates verified `2026-12-12`
- [MODEL_TIERS.md](./MODEL_TIERS.md) — Quality tiers per task type with benchmark citations
- [PROMPTS.md](./PROMPTS.md) — Plain-English intake system prompt, Zod schema, and failure handling
- [TESTS.md](./TESTS.md) — Automated Vitest suite breakdown (`36` tests across `11` files)
- [RETRO.md](./RETRO.md) — Engineering retrospective covering hard bugs, reversed decisions, AI tool usage, and self-ratings
- [BUILD_LOG.md](./BUILD_LOG.md) — Daily progress log matching `git log`
- [GTM.md](./GTM.md) — Target user persona, zero-budget 100-user launch plan, and Meterline distribution moat
- [UNIT_ECONOMICS.md](./UNIT_ECONOMICS.md) — LTV, channel CAC, funnel break-even math, and `$1M ARR` path
- [METRICS.md](./METRICS.md) — North Star metric, input drivers, instrumentation, and pivot triggers
- [LANDING_COPY.md](./LANDING_COPY.md) — Hero headline, CTA copy, social proof, and 5-question FAQ
- [LAUNCH_POST.md](./LAUNCH_POST.md) — Show HN / Product Hunt announcement post and 6-part X launch thread
