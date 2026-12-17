# Project Retrospective — MeterCheck

## 1. The Hardest Bug You Hit & How You Found It
The hardest bug was intermittent plain-English intake (`POST /api/intake`) and live spot-check (`POST /api/spot-check`) failures against Google's Gemini API, even with a valid `AQ.` API key and healthy Neon rate/spend limits (`$0.005` spent out of `$4.00/day`).

Initially, I suspected a bad URL query key format or JSON truncation causing empty responses. I switched authentication to the `x-goog-api-key` header and raised `maxOutputTokens` from `800` to `1,600` after noticing `gemini-4-hydrogen` burned `618` reasoning tokens before emitting JSON. Even after that, users hit timeouts during free-tier traffic spikes.

To isolate the root cause, I ran a direct diagnostic probe timing every active model on `generativelanguage.googleapis.com/v1beta`. That proved two bugs compounding each other: first, `gemini-3.5-flash-lite` intermittently threw `HTTP 503` demand spikes (~1.8s), triggering a single fallback to `gemini-4-hydrogen`; second, `gemini-4-hydrogen` spent over `14–15s` reasoning (even with `thinkingBudget: 0`), hitting our `8s`/`10s` `AbortController` caps every time.

Benchmarking alternatives (`gemini-3.5-flash` with `thinkingBudget: 0` at `1.1s`, `gemini-3.6-flash` at `3.6s`, `gemini-flash-lite-latest` at `2.6s`) solved it. I extracted `callGeminiWithFallback` (`src/lib/llm/gemini.ts`), stripped `thought: true` response parts, added fast Flash/Flash-Lite fallback chains with a hard `totalBudgetMs` cap (`16–18s`), and exported `maxDuration = 30`. Live tests immediately recovered via fallback with HTTP `200`.

---

## 2. A Decision You Reversed & What Changed Your Mind
On Day 1, I deliberately avoided modern SaaS styling polish, kept the full multi-line manual editor open vertically above the fold, and applied `IBM Plex Mono` (`font-mono`) heavily across UI labels, buttons, KPI numbers, badges, tables, and the footer to give MeterCheck a stark, utilitarian spreadsheet look.

Stepping back to view the site as a cold visitor from Hacker News changed my mind in two steps. First, open vertical forms pushed the actual output—what the tool computes—below the first viewport, leaving visitors unsure what to do on landing. Second, stamping monospace typography onto every button, eyebrow, and headline dollar figure made the interface feel cramped and dated rather than crisp and readable.

I reversed both choices without slipping into glossy AI dark-mode tropes. On Day 2, I rebuilt `/` into a 2-column Audit Studio (`MeterCheckWorkspace`) with segmented tabs, collapsible line rows, and an immediate right-hand Sample Cost Audit Ledger above the fold. On Day 5, I replaced IBM Plex with variable **Geist** and **Geist Mono**, converting UI chrome and KPI numerals to clean `tabular-nums` sans while reserving monospace strictly for code snippets, CSV rows, report hashes, and character counters.

---

## 3. How Your Intake Prompt Evolved
Here is the exact assignment example input that broke my early intake parser:
> *"We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."*

Early prompt versions failed on that input in three ways:
1. **Unmapped aliases & missing secondary models:** The LLM emitted `"gpt-4"` for line 1 and `"unspecified"` for the nightly tagging job (whose model isn't named). Strict Zod verification against `MODEL_BY_ID` immediately rejected both lines with `schema_mismatch`.
2. **LLM arithmetic drift:** Without an explicit guardrail, the model tried to estimate savings inside `assumptionsNote`, mixing stale 2024 prices into an otherwise deterministic workflow.
3. **Markdown code fences & truncation:** Models wrapped output in ```` ```json ... ``` ```` blocks or ran out of tokens mid-array under smaller output budgets.

To fix this in `PROMPTS.md` (`src/lib/intake/prompt.ts`), I explicitly instructed *"Do NOT calculate dollar costs or recommend cheaper models,"* embedded all 19 allowed catalog IDs alongside concrete family mappings (`"GPT-4" -> "gpt-6.2-sol"`), required every guessed token count or mapped model to be listed inside `inferredFields` for Step 2 user review, stripped markdown fences safely in `parseIntakeJsonResponse`, and bumped output budget to `1,600` tokens.

---

## 4. How You Used AI Coding Tools (And Where They Were Wrong)
I used Google Antigravity's coding agent throughout the week to scaffold Next.js 16 App Router boilerplate, Tailwind grid layouts, Zod schemas, CSV aggregation helpers, and Vitest test suites, while writing/reviewing git commits incrementally across each feature boundary.

What I never trusted AI tools with was financial ground truth, security boundaries, or live production checks. Every per-token rate, prompt-caching multiplier, daily budget lock (`llm_daily_usage`), and Lighthouse score was independently verified against official docs (`PRICING_SOURCES.md`) and live endpoints rather than accepted on faith.

One clear mistake I caught happened early in pricing modeling: the initial draft assumed uniform `1,024`-token minimum prompt caching across all providers, included retired DeepSeek model aliases (`deepseek-v4-flash`, `deepseek-v3`), and allowed Fireworks AI batch discounts to stack multiplicatively on top of prompt caching. Cross-checking official docs exposed all three errors—DeepSeek's automatic prefix cache starts at `64` tokens (`deepseek-flash` handles both thinking/non-thinking modes) and Fireworks Flex/Spot pricing does not stack with prompt caching—which I corrected in `catalog.ts`, `engine.ts`, and our non-stacking unit test.

---

## 5. Self-Rating (1–10)
- **Discipline — 7/10:** I started on Day 1, kept commits and CI clean across five distinct calendar days, and logged a missed Dec 15 honestly with zero hours rather than backdating—though taking a full day off left catch-up compression on Days 5–6.
- **Code quality — 9/10:** Every pricing rule, lever cascade, schema guardrail, Resend emailer, and Gemini retry path is separated into small, typed, DRY modules backed by 36 fast Vitest tests and zero lint warnings.
- **Design sense — 8/10:** Shifting from an open vertical form in IBM Plex Mono to a compact 2-column Geist Audit Studio yielded a crisp, scannable ledger scoring 98–100 across Mobile Lighthouse categories without generic gradients or visual fluff.
- **Problem-solving — 9/10:** Instead of guessing why AI endpoints flaked, I benchmarked every live Gemini model directly against the user's auth key and isolated both thinking-token timeouts and `503` demand spikes into a fast, measurable fix.
- **Product thinking — 8/10:** Scoping AI strictly to plain-English extraction with mandatory inferred-field review, staying honest under `$50/mo`, and gating email until after results deliver builds genuine developer trust before the Meterline pitch.
