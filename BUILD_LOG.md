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
**Learned:** DeepSeek consolidated legacy models onto `deepseek-v4-pro` and `deepseek-flash` (thinking/non-thinking) with a 64-token cache minimum rather than 1,024 tokens, which changed one caching test assumption until verified against official docs. Also learned `gemini-2.5-flash` is deprecated in favor of `gemini-3.5-flash-lite` / `gemini-4-hydrogen`.
**Stuck on:** Initial domain verification attempts stalled briefly before `nc.me` resolved cleanly; still need Neon Postgres URL, Gemini API key, Resend API key, and to schedule 3 real LLM-user interviews.
**Tomorrow:** Provision Neon Postgres, Resend DNS for `meterchec.me`, and Gemini key; implement backend report persistence, lead capture, transactional report emails, `/r/[id]` public share route, and dynamic OG image generation; begin customer interview outreach.
