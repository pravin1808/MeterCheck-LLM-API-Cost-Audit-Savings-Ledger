# Launch Post & X Thread — MeterCheck

Live tool: https://metercheck-eta.vercel.app/  
Source & pricing references: https://github.com/pravin1808/MeterCheck-LLM-API-Cost-Audit-Savings-Ledger

---

## 1. Show HN / Product Hunt Announcement Post

### Show HN: MeterCheck – Zero-login audit for LLM API waste without double-counting levers

Most teams pick a frontier model when they ship their first AI feature, wire up raw synchronous API calls, and never revisit the billing setup—even after half their volume turns out to be ticket tagging, routing, or repeated 3k-token system prompts.

Existing "AI savings calculators" usually do one of two annoying things: lock simple math behind an email wall, or slap unrealistic `"save 90%"` percentages on top of each other without realizing that prompt caching on a model you just downgraded away isn't real savings.

So we built **MeterCheck** (for **Meterline**, a committed-use LLM capacity and routing gateway): a free, no-login audit ledger that benchmarks **19 current models across 6 providers** (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and Fireworks open-weight models) using verified pricing pages (`PRICING_SOURCES.md`).

**How it works differently:**
- **Strict sequential cascade (zero double-counting):** We calculate levers strictly in order: *Model Downgrade → Prompt Caching → 24h Async Batching → Complexity Routing → 20% Committed Capacity*, enforcing quality tiers per task so tiny models never get suggested for multi-step agents.
- **Plain English + CSV + Live Spot-Check:** Describe your stack in plain English (powered by schema-validated Gemini with full manual fallback), drop in an OpenAI/Anthropic usage CSV, or test one real prompt side-by-side (`Gemini 4 Hydrogen` vs `Gemini 3.5 Flash-Lite`) before switching anything.
- **Honest when there's nothing to save:** If your stack saves less than `$50/month`, MeterCheck tells you migration isn't worth the engineering sprint and lets you subscribe to provider price-drop alerts instead.
- **Privacy by default:** Drafts stay in browser `localStorage`. Only if you choose to save a report do we email a sanitized `/r/[id]` share link and dynamic Open Graph card with your email and company stripped out.

Try it on your actual workloads (or embed `<script src="https://metercheck-eta.vercel.app/widget.js">` in a blog post) and tell us where our model-tier assumptions feel too conservative or too aggressive.

---

## 2. X / Twitter Launch Thread (6 Posts)

**1/6**  
Most startups pick GPT-6.3 Astra or Claude Opus on Day 1 and keep sending 200k nightly ticket-tagging jobs to frontier endpoints 6 months later.  
We built **MeterCheck** to audit your exact LLM API waste in 60 seconds—without signing up or handing over your email first:  
https://metercheck-eta.vercel.app/

**2/6**  
Why existing cost calculators lie: they add prompt-caching discounts on top of batch discounts on top of flagship prices—even when you should swap the model entirely.  
MeterCheck runs 5 deterministic levers in strict order so every dollar saved reconciles to the penny.

**3/6**  
Hardest part of cost calculators? Nobody knows their exact token counts off the top of their head.  
Paste *"We run a support bot on GPT-4, 40k chats/mo, long system prompt, plus 200k nightly ticket tags"*, review every `Inferred` field, or just upload your OpenAI/Anthropic usage CSV directly.

**4/6**  
We don't let LLMs guess your dollar math.  
AI is strictly limited to turning messy English into JSON (`< $5/day` server cap, manual fallback always ready). Every price traces directly to official docs across OpenAI, Anthropic, Google, Mistral, DeepSeek Peak/Off-Peak, and Fireworks AI.

**5/6**  
Also built two things engineers actually use:  
- **Live Spot-Check:** run 1 real prompt on mid-tier vs lower-cost side-by-side before migrating  
- **Sanitized `/r/[id]` Share Links:** email + company stripped automatically, clean print/PDF view, and a live OG card for your CFO/CTO Slack thread.

**6/6**  
And if your audit shows `< $50/mo` savings? We literally tell you not to bother migrating—opt into price-change alerts instead.  
Inspect the math (`PRICING_SOURCES.md` + `MODEL_TIERS.md`) or embed our 1-tag calculator on your engineering blog (`/embed`). Feedback welcome!
