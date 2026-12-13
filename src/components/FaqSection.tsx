import { ChevronDown } from "lucide-react";

const FAQ_ITEMS = [
  {
    q: "Is my data stored?",
    a: "No workload data or prompt text is stored while you calculate. Drafts stay strictly inside your browser's localStorage until you explicitly save a report with your email. Shared /r/[id] links automatically strip your email, company name, and role.",
  },
  {
    q: "How accurate is this?",
    a: "Every per-token rate, prompt-caching multiplier, and batch discount comes straight from official provider pricing pages verified on 2026-12-12, with zero AI guessing in the cost math. Real-world savings depend on your actual cache hit ratio (modeled at 90% read / 10% refresh) and prompt lengths.",
  },
  {
    q: "Why are the five levers applied in a strict order?",
    a: "Crediting prompt caching on a flagship model you just recommended replacing double-counts savings you wouldn't actually realize. MeterCheck applies Model Downgrade → Prompt Caching → 24h Batch → Complexity Routing → Meterline 20% sequentially so every dollar sums accurately.",
  },
  {
    q: "Do you use AI to calculate the savings?",
    a: "No. An LLM is used only once—inside the optional Plain-English parser to extract structured fields for your review before any math runs. All pricing lookups, quality guardrails, and dollar calculations run in deterministic TypeScript code.",
  },
  {
    q: "What happens if my setup is already efficient?",
    a: "We tell you honestly. Whenever total estimated savings are under $50/month, MeterCheck skips the sales pitch and tells you switching may not justify engineering time—offering optional price-drop alerts instead.",
  },
];

export function FaqSection() {
  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="rounded-lg border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-6"
    >
      <div className="border-b border-[#E2E8F0] pb-3.5">
        <h2 id="faq-heading" className="text-sm font-semibold text-[#0F172A]">
          Frequently Asked Questions
        </h2>
        <p className="mt-0.5 text-xs text-[#475569]">
          Methodology, data privacy, and accuracy guarantees.
        </p>
      </div>

      <div className="divide-y divide-[#E2E8F0]">
        {FAQ_ITEMS.map((item) => (
          <details key={item.q} className="group py-3.5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium text-[#0F172A]">
              <span>{item.q}</span>
              <ChevronDown
                className="h-4 w-4 shrink-0 text-[#475569] transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <p className="mt-2 max-w-3xl text-xs leading-relaxed text-[#475569]">
              {item.a}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}
