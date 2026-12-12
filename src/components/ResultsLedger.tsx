import type { CostReport } from "@/lib/cost-engine";
import { TASK_TYPE_LABELS } from "@/lib/cost-engine";
import { LeverBreakdownChart } from "./LeverBreakdownChart";

interface ResultsLedgerProps {
  report: CostReport;
  onJumpToSave?: () => void;
}

function formatUsd(amount: number): string {
  return `$${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function ResultsLedger({ report, onJumpToSave }: ResultsLedgerProps) {
  const { totals, tierClassification, lines } = report;
  const pctReduction =
    totals.currentMonthlySpend > 0
      ? (totals.monthlySavings / totals.currentMonthlySpend) * 100
      : 0;

  return (
    <section
      aria-labelledby="results-heading"
      className="space-y-6"
      aria-live="polite"
    >
      {/* Headline Architectural Ledger */}
      <div className="border border-[#09090B] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#09090B] px-5 py-3 text-white">
          <div className="flex items-center gap-2.5">
            <h2
              id="results-heading"
              className="font-mono text-xs font-semibold uppercase tracking-wider"
            >
              Cost Audit Ledger
            </h2>
            <span className="border border-white/25 px-2 py-0.5 font-mono text-[11px] text-white/80">
              {lines.length} {lines.length === 1 ? "line" : "lines"}
            </span>
          </div>
          <span className="font-mono text-xs text-emerald-300">
            −{pctReduction.toFixed(1)}% projected monthly spend
          </span>
        </div>

        <div className="grid divide-y divide-[#E4E4E7] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="p-5 sm:p-6">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#52525B]">
              Current Monthly Spend
            </p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#B91C1C] sm:text-3xl">
              {formatUsd(totals.currentMonthlySpend)}
            </p>
            <p className="mt-1.5 text-xs text-[#52525B]">
              Uncached on-demand list pricing
            </p>
          </div>

          <div className="p-5 sm:p-6">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#52525B]">
              Optimized Monthly Spend
            </p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#09090B] sm:text-3xl">
              {formatUsd(totals.optimizedMonthlySpend)}
            </p>
            <p className="mt-1.5 font-mono text-xs tabular-nums text-[#52525B]">
              Self-serve: {formatUsd(totals.optimizedSelfServeSpend)} · −20%
              Meterline
            </p>
          </div>

          <div className="bg-[#ECFDF5] p-5 sm:p-6">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#065F46]">
              Potential Annual Savings
            </p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#065F46] sm:text-3xl">
              {formatUsd(totals.annualSavings)}
            </p>
            <p className="mt-1.5 font-mono text-xs font-medium tabular-nums text-[#065F46]">
              {formatUsd(totals.monthlySavings)}/month saved
            </p>
          </div>
        </div>
      </div>

      {/* High-Savings vs Already-Efficient Honesty Banners */}
      {tierClassification === "high_savings" && (
        <div className="border-2 border-[#065F46] bg-[#ECFDF5] p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#065F46]">
                High-Savings Opportunity (&gt; $1,000/mo)
              </p>
              <h3 className="mt-1 text-base font-semibold text-[#09090B]">
                Lock in {formatUsd(totals.monthlySavings)}/month with Meterline
                routing + committed capacity
              </h3>
              <p className="mt-1 max-w-2xl text-sm text-[#3F3F46]">
                Your traffic profile qualifies for Meterline&apos;s automated
                routing gateway and flat 20% committed-capacity discount—adding{" "}
                <span className="font-mono font-semibold tabular-nums">
                  {formatUsd(totals.levers.meterline)}/mo
                </span>{" "}
                beyond self-serve changes.
              </p>
            </div>
            {onJumpToSave && (
              <button
                type="button"
                onClick={onJumpToSave}
                className="shrink-0 cursor-pointer border border-[#065F46] bg-[#065F46] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#047857]"
              >
                Save Report &amp; Book Call
              </button>
            )}
          </div>
        </div>
      )}

      {tierClassification === "already_efficient" && (
        <div className="border border-[#D4D4D8] bg-white p-5 sm:p-6">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#52525B]">
            Honest Assessment (&lt; $50/mo savings)
          </p>
          <h3 className="mt-1 text-base font-semibold text-[#09090B]">
            Your LLM stack is already cost-efficient.
          </h3>
          <p className="mt-1 max-w-2xl text-sm text-[#52525B]">
            Total estimated savings are under $50/month, so re-architecting
            providers right now may not justify engineering time. Save your
            stack below for quiet alerts when providers drop prices.
          </p>
        </div>
      )}

      {/* Savings Breakdown Waterfall & Lever Chart */}
      <LeverBreakdownChart
        currentMonthlySpend={totals.currentMonthlySpend}
        optimizedMonthlySpend={totals.optimizedMonthlySpend}
        levers={totals.levers}
        totalMonthlySavings={totals.monthlySavings}
      />

      {/* Per-Line Detailed Breakdown */}
      <div className="space-y-4">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#52525B]">
            Per-Line Breakdown &amp; Top 3 Qualifying Models
          </h3>
          <span className="font-mono text-xs text-[#52525B]">
            Sorted by effective monthly cost
          </span>
        </div>

        {lines.map((line, index) => (
          <article
            key={line.lineId}
            className="border border-[#E4E4E7] bg-white p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E4E4E7] pb-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="border border-[#D4D4D8] bg-[#FAFAF9] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#52525B]">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h4 className="text-base font-semibold text-[#09090B]">
                    {line.label}
                  </h4>
                  <span className="border border-[#E4E4E7] bg-[#FAFAF9] px-2 py-0.5 font-mono text-xs text-[#52525B]">
                    {TASK_TYPE_LABELS[line.taskType]}
                  </span>
                </div>

                <p className="font-mono text-sm text-[#09090B]">
                  <span>
                    {line.currentModel.name} ({formatUsd(line.currentMonthlyCost)}
                    /mo)
                  </span>
                  <span className="mx-2 text-[#52525B]" aria-hidden="true">
                    →
                  </span>
                  <span className="font-semibold text-[#065F46]">
                    {line.recommendedModel.name} (
                    {formatUsd(line.optimizedWithMeterlineCost)}/mo)
                  </span>
                </p>

                <p className="text-sm text-[#52525B]">{line.reason}</p>

                {line.qualityNote && (
                  <p className="font-mono text-xs text-[#B45309]">
                    Note: {line.qualityNote}
                  </p>
                )}
              </div>

              <div className="border border-[#E4E4E7] bg-[#FAFAF9] px-4 py-2.5 text-left sm:text-right">
                <p className="font-mono text-[11px] uppercase text-[#52525B]">
                  Total Line Savings
                </p>
                <p className="font-mono text-lg font-semibold tabular-nums text-[#065F46]">
                  {formatUsd(line.totalMonthlySavings)}/mo
                </p>
                <p className="font-mono text-[11px] tabular-nums text-[#52525B]">
                  Self-serve: {formatUsd(line.selfServeMonthlySavings)}/mo
                </p>
              </div>
            </div>

            {/* Compact Lever Math Strip */}
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 border-b border-[#E4E4E7] pb-3 font-mono text-xs text-[#52525B]">
              <span>
                Downgrade:{" "}
                <strong className="text-[#09090B]">
                  −{formatUsd(line.levers.downgrade)}
                </strong>
              </span>
              <span>
                Caching:{" "}
                <strong className="text-[#09090B]">
                  −{formatUsd(line.levers.caching)}
                </strong>
              </span>
              <span>
                Batch:{" "}
                <strong className="text-[#09090B]">
                  −{formatUsd(line.levers.batch)}
                </strong>
              </span>
              <span>
                Routing:{" "}
                <strong className="text-[#09090B]">
                  −{formatUsd(line.levers.routing)}
                </strong>
              </span>
              <span>
                Meterline 20%:{" "}
                <strong className="text-[#065F46]">
                  −{formatUsd(line.levers.meterline)}
                </strong>
              </span>
            </div>

            {line.routingAssumedSplit > 0 && line.routingTargetModel && (
              <p className="mt-3 border-l-2 border-[#D4D4D8] pl-3 text-xs text-[#52525B]">
                <strong className="text-[#09090B]">
                  Routing split ({Math.round(line.routingAssumedSplit * 100)}% →{" "}
                  {line.routingTargetModel.name}):
                </strong>{" "}
                {line.routingSplitReason}
              </p>
            )}

            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E4E4E7] font-mono text-[#52525B]">
                    <th className="py-2 pr-3 font-medium">
                      Top 3 Qualifying Models
                    </th>
                    <th className="py-2 pr-3 font-medium">Tier</th>
                    <th className="py-2 pr-3 text-right font-medium">
                      List / mo
                    </th>
                    <th className="py-2 pr-3 text-right font-medium">
                      Post-Cache &amp; Batch
                    </th>
                    <th className="py-2 font-medium">Trade-off</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E4E7]">
                  {line.topAlternatives.map((alt, altIndex) => (
                    <tr
                      key={alt.modelId}
                      className={altIndex === 0 ? "bg-[#ECFDF5]/40" : undefined}
                    >
                      <td className="py-2.5 pr-3 font-medium text-[#09090B]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span>{alt.name}</span>
                          <span className="font-normal text-[#52525B]">
                            ({alt.providerLabel})
                          </span>
                          {altIndex === 0 && (
                            <span className="border border-[#065F46]/40 bg-[#ECFDF5] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#065F46]">
                              Best Match
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 font-mono uppercase text-[#52525B]">
                        {alt.qualityTier}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-[#52525B]">
                        {formatUsd(alt.monthlyStandardCost)}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono font-semibold tabular-nums text-[#09090B]">
                        {formatUsd(alt.monthlyEffectiveCost)}
                      </td>
                      <td className="py-2.5 text-[#52525B]">{alt.tradeOff}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        ))}
      </div>

      {/* Transparent Methodology Footnote */}
      <div className="border border-[#E4E4E7] bg-white p-5">
        <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#09090B]">
          Methodology &amp; Lever Order
        </h3>
        <ul className="mt-2.5 space-y-1.5 text-xs text-[#52525B]">
          {report.leverOrderExplanation.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p className="mt-3 font-mono text-xs text-[#52525B]">
          {report.meterlineDiscountAssumption}
        </p>
      </div>
    </section>
  );
}
