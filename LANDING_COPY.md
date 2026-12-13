# Landing Copy — MeterCheck

## Hero Headline (8 words)
Cut your LLM API bill without hurting quality.

## Subheadline (19 words)
Audit your AI spend across six providers in 60 seconds—model tiers, caching, batching, and routing with zero double-counting.

## Primary CTA Copy
Run Free Cost Audit →

---

## Social Proof Block *(Mocked — Illustrative Launch Copy)*

> **Mocked — Not real user quotes:**
> - *"We were spending $4,200/month sending simple ticket tags to a flagship endpoint. MeterCheck showed a 74% cut in 45 seconds without changing our product quality."* — **Mocked Engineering Lead, B2B SaaS**
> - *"Finally a calculator that doesn't invent fake savings or ask for my credit card before showing the math."* — **Mocked Founding CTO, Seed-stage AI Tool**
> - *"Seeing the exact order of operations—downgrade before caching—gave our finance review numbers we could actually defend."* — **Mocked Platform Engineer**

---

## Frequently Asked Questions (5 Questions)

### 1. Is my data stored?
No workload data or prompt text is stored while you calculate. Drafts stay strictly inside your browser's `localStorage` until you explicitly choose to save a report with your email. Even then, shared `/r/[id]` links automatically strip your email, company name, and role—and if you use the optional Plain-English AI parser, note that Google AI Studio free-tier inputs should never contain secrets or customer PII.

### 2. How accurate is this?
Every per-token rate, prompt-caching multiplier, and batch discount comes straight from official provider pricing pages verified on **2026-12-12** (`PRICING_SOURCES.md`), with zero AI guessing in the cost math. Real-world savings depend on your actual cache hit ratio (modeled conservatively at 90% read / 10% TTL refresh) and how closely your prompt lengths match your estimate.

### 3. Why are the five levers applied in a strict order?
If a calculator recommends downgrading from an \$8/1M model to a \$0.15/1M model *and* also credits you for caching on the \$8/1M model, it double-counts dollars you wouldn't actually save. MeterCheck cascades **Model Downgrade → Prompt Caching → 24h Batch Pricing → Complexity Routing → Meterline 20%** strictly sequentially so every saved dollar adds up cleanly.

### 4. Do you use AI to calculate the savings?
No. An LLM is used in **one place only**: converting optional plain-English descriptions into structured form fields, which you review and edit before calculating. Every model recommendation, quality-tier filter, and dollar figure runs in deterministic TypeScript code—and the whole tool works even if AI intake is turned off.

### 5. What happens if my setup is already efficient?
We tell you honestly. Whenever total estimated savings are under \$50/month, MeterCheck skips the sales pitch and tells you switching likely isn't worth the engineering time—offering optional price-drop alerts if providers cut rates for your stack later.
