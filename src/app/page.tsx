import { MODEL_CATALOG } from "@/lib/cost-engine";
import { MeterCheckWorkspace } from "@/components/MeterCheckWorkspace";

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
              Pricing Ledger
            </a>
            <span className="hidden border border-[#E4E4E7] bg-[#FAFAF9] px-2.5 py-1 font-mono text-xs text-[#52525B] sm:inline">
              Verified 2026-12-12
            </span>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
        {/* Editorial Hero + Deterministic Spec Strip */}
        <section className="grid border border-[#E4E4E7] bg-white lg:grid-cols-3">
          <div className="p-6 sm:p-8 lg:col-span-2">
            <p className="font-mono text-xs uppercase tracking-wider text-[#065F46]">
              Zero-Login LLM Spend Audit
            </p>
            <h1 className="mt-2 max-w-xl text-2xl font-semibold tracking-tight text-[#09090B] sm:text-3xl">
              Cut your LLM API bill with verifiable math.
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#52525B]">
              Stop routing every prompt to flagship frontier endpoints. Measure
              exact monthly savings across model downgrades, prompt caching,
              24-hour batching, complexity routing, and committed capacity.
            </p>
          </div>

          <aside
            aria-label="Audit methodology summary"
            className="border-t border-[#E4E4E7] bg-[#FAFAF9] p-6 font-mono text-xs lg:border-l lg:border-t-0"
          >
            <p className="font-semibold uppercase tracking-wider text-[#09090B]">
              Audit Guarantees
            </p>
            <dl className="mt-3 space-y-2.5 text-[#52525B]">
              <div className="flex justify-between gap-2 border-b border-[#E4E4E7] pb-1.5">
                <dt>Providers / Models</dt>
                <dd className="font-semibold text-[#09090B]">
                  6 / {MODEL_CATALOG.length}
                </dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-[#E4E4E7] pb-1.5">
                <dt>Pricing Source</dt>
                <dd className="font-semibold text-[#09090B]">Official APIs</dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-[#E4E4E7] pb-1.5">
                <dt>Double-Counting</dt>
                <dd className="font-semibold text-[#065F46]">Zero (Sequential)</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>AI in Cost Math</dt>
                <dd className="font-semibold text-[#09090B]">None (Pure TS)</dd>
              </div>
            </dl>
          </aside>
        </section>

        <div id="calculator">
          <MeterCheckWorkspace />
        </div>

        {/* Full Reference Pricing Ledger */}
        <section
          aria-labelledby="catalog-heading"
          className="border border-[#E4E4E7] bg-white"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E7] bg-[#FAFAF9] px-5 py-3.5">
            <h2
              id="catalog-heading"
              className="text-sm font-semibold text-[#09090B]"
            >
              Verified Pricing Ledger ({MODEL_CATALOG.length} models across 6
              providers)
            </h2>
            <span className="font-mono text-xs text-[#52525B]">
              USD per 1M tokens · Checked 2026-12-12
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E4E4E7] bg-white font-mono text-[#52525B]">
                  <th className="px-5 py-2.5 font-medium">Provider</th>
                  <th className="px-3 py-2.5 font-medium">Model</th>
                  <th className="px-3 py-2.5 font-medium">Tier</th>
                  <th className="px-3 py-2.5 text-right font-medium">
                    Input / 1M
                  </th>
                  <th className="px-3 py-2.5 text-right font-medium">
                    Output / 1M
                  </th>
                  <th className="px-3 py-2.5 text-right font-medium">
                    Cache Read
                  </th>
                  <th className="px-3 py-2.5 text-right font-medium">
                    Batch Off
                  </th>
                  <th className="px-5 py-2.5 text-right font-medium">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4E7]">
                {MODEL_CATALOG.map((model) => (
                  <tr key={model.id} className="hover:bg-[#FAFAF9]">
                    <td className="px-5 py-2.5 text-[#52525B]">
                      {model.providerLabel}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-[#09090B]">
                      {model.name}
                    </td>
                    <td className="px-3 py-2.5 font-mono uppercase text-[#52525B]">
                      {model.sizeTier}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#09090B]">
                      ${model.inputPer1M.toFixed(2)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#09090B]">
                      ${model.outputPer1M.toFixed(2)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#52525B]">
                      {model.cachedReadPer1M !== null
                        ? `$${model.cachedReadPer1M.toFixed(3).replace(/0$/, "")}`
                        : "—"}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#52525B]">
                      {model.batchDiscount > 0
                        ? `${Math.round(model.batchDiscount * 100)}%`
                        : "—"}
                    </td>
                    <td className="px-5 py-2.5 text-right font-mono">
                      <a
                        href={model.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#065F46] underline underline-offset-2 hover:text-[#09090B]"
                      >
                        Docs ↗
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E4E4E7] bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-4 font-mono text-xs text-[#52525B] sm:px-6">
          <span>
            MeterCheck · Built for Meterline (fictional assignment company)
          </span>
          <span>
            Form drafts stay in your browser unless you explicitly save a
            report.
          </span>
        </div>
      </footer>
    </div>
  );
}
