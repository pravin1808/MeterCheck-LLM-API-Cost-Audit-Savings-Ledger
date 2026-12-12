import { MODEL_CATALOG, PROVIDER_LABELS } from "@/lib/cost-engine";
import type { ProviderId } from "@/lib/cost-engine";
import { MeterCheckWorkspace } from "@/components/MeterCheckWorkspace";

const PROVIDERS: ProviderId[] = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "fireworks",
];

export default function HomePage() {
  return (
    <div className="min-h-screen">
      <header className="border-b border-[#E4E4E7] bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-baseline gap-3">
            <span className="font-mono text-base font-semibold tracking-tight text-[#09090B]">
              MeterCheck
            </span>
            <span className="text-xs text-[#52525B]">
              by Meterline · LLM API Cost Audit
            </span>
          </div>
          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-4 text-xs text-[#52525B]"
          >
            <a href="#calculator" className="hover:text-[#09090B]">
              Audit Tool
            </a>
            <a href="#catalog-heading" className="hover:text-[#09090B]">
              Pricing Catalog
            </a>
            <span className="hidden border border-[#E4E4E7] bg-[#FAFAF9] px-2.5 py-1 font-mono text-xs text-[#52525B] sm:inline">
              Verified 2026-12-12
            </span>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
        <section className="border border-[#E4E4E7] bg-white p-6 sm:p-8">
          <p className="font-mono text-xs uppercase tracking-wider text-[#065F46]">
            Free LLM Spend Audit · No Login Required
          </p>
          <h1 className="mt-2 max-w-2xl text-2xl font-semibold tracking-tight text-[#09090B] sm:text-3xl">
            Cut your LLM API bill with verifiable math.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#52525B]">
            Audit every workload line across six providers—model tiers, prompt
            caching, 24-hour batching, complexity routing, and committed
            capacity—with zero double-counting.
          </p>
        </section>

        <div id="calculator">
          <MeterCheckWorkspace />
        </div>

        <section
          aria-labelledby="catalog-heading"
          className="border border-[#E4E4E7] bg-white"
        >
          <div className="flex items-center justify-between border-b border-[#E4E4E7] px-5 py-3.5">
            <h2
              id="catalog-heading"
              className="text-sm font-semibold text-[#09090B]"
            >
              Supported Pricing Catalog ({MODEL_CATALOG.length} verified models)
            </h2>
            <span className="font-mono text-xs text-[#52525B]">
              USD / 1M tokens (input / output)
            </span>
          </div>

          <div className="grid divide-y divide-[#E4E4E7] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
            {PROVIDERS.map((provider, index) => {
              const models = MODEL_CATALOG.filter(
                (m) => m.provider === provider,
              );
              const needsTopBorder = index >= 2;
              return (
                <div
                  key={provider}
                  className={`p-5 ${needsTopBorder ? "sm:border-t sm:border-[#E4E4E7]" : ""}`}
                >
                  <h3 className="font-mono text-xs font-semibold uppercase tracking-wide text-[#52525B]">
                    {PROVIDER_LABELS[provider]}
                  </h3>
                  <ul className="mt-3 space-y-2">
                    {models.map((m) => (
                      <li
                        key={m.id}
                        className="flex items-baseline justify-between gap-2 text-sm"
                      >
                        <span className="font-medium text-[#09090B]">
                          {m.name}
                        </span>
                        <span className="font-mono text-xs tabular-nums text-[#52525B]">
                          ${m.inputPer1M.toFixed(2)} / ${m.outputPer1M.toFixed(2)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
