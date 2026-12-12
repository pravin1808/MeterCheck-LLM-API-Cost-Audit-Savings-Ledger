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
      <div className="border border-[#E4E4E7] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E7] bg-[#FAFAF9] px-5 py-3">
          <h2
            id="results-heading"
            className="font-mono text-xs font-semibold uppercase tracking-wider text-[#09090B]"
          >
            Audit Ledger Summary
          </h2>
          <span className="font-mono text-xs text-[#52525B]">
            {lines.length} workload {lines.length === 1 ? "line" : "lines"} evaluated
          </span>
        </div>

        <div className="grid divide-y divide-[#E4E4E7] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="p-5 sm:p-6">
            <p className="font-mono text-xs uppercase tracking-wide text-[#52525B]">
              Current Monthly Spend
            </p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#B91C1C] sm:text-3xl">
              {formatUsd(totals.currentMonthlySpend)}
            </p>
            <p className="mt-1 text-xs text-[#52525B]">
              On-demand list rates, uncached
            </p>
          </div>

          <div className="p-5 sm:p-6">
            <p className="font-mono text-xs uppercase tracking-wide text-[#52525B]">
              Optimized Monthly Spend
            </p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#09090B] sm:text-3xl">
              {formatUsd(totals.optimizedMonthlySpend)}
            </p>
            <p className="mt-1 font-mono text-xs tabular-nums text-[#52525B]">
              Self-serve: {formatUsd(totals.optimizedSelfServeSpend)} · −
              {pctReduction.toFixed(1)}% total
            </p>
          </div>

          <div className="bg-[#ECFDF5]/60 p-5 sm:p-6">
            <p className="font-mono text-xs uppercase tracking-wide text-[#065F46]">
              Potential Annual Savings
            </p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#065F46] sm:text-3xl">
              {formatUsd(totals.annualSavings)}
            </p>
            <p className="mt-1 font-mono text-xs tabular-nums text-[#065F46]">
              {formatUsd(totals.monthlySavings)}/month saved
            </p>
          </div>
        </div>
      </div>

      {tierClassification === "high_savings" && (
        <div className="border-2 border-[#065F46] bg-[#ECFDF5] p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#065F46]">
                High-Impact Workload (&gt; $1,000/mo savings)
              </p>
              <h3 className="mt-1 text-base font-semibold text-[#09090B]">
                Capture {formatUsd(totals.monthlySavings)}/month with Meterline
                routing + committed capacity
              </h3>
              <p className="mt-1 max-w-2xl text-sm text-[#3F3F46]">
                Your volume qualifies for Meterline&apos;s automated routing
                gateway and flat 20% committed-use discount (adding{" "}
                <span className="font-mono font-semibold tabular-nums">
                  {formatUsd(totals.levers.meterline)}/mo
                </span>{" "}
                on top of self-serve fixes).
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
            Your stack is already fairly lean.
          </h3>
          <p className="mt-1 max-w-2xl text-sm text-[#52525B]">
            Estimated savings are under $50/month—switching providers right now
            may not justify engineering effort. Save your stack below to get a
            quiet alert if providers drop prices for your models.
          </p>
        </div>
      )}

      <LeverBreakdownChart
        levers={totals.levers}
        totalMonthlySavings={totals.monthlySavings}
      />

      <div className="space-y-4">
        <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#52525B]">
          Per-Line Breakdown &amp; Top 3 Alternatives
        </h3>

        {lines.map((line) => (
          <article
            key={line.lineId}
            className="border border-[#E4E4E7] bg-white p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E4E4E7] pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-base font-semibold text-[#09090B]">
                    {line.label}
                  </h4>
                  <span className="border border-[#E4E4E7] bg-[#FAFAF9] px-2 py-0.5 font-mono text-xs text-[#52525B]">
                    {TASK_TYPE_LABELS[line.taskType]}
                  </span>
                </div>
                <p className="mt-2 font-mono text-sm text-[#09090B]">
                  <span>
                    {line.currentModel.name} (
                    {formatUsd(line.currentMonthlyCost)}/mo)
                  </span>
                  <span className="mx-2 text-[#52525B]" aria-hidden="true">
                    →
                  </span>
                  <span className="font-semibold text-[#065F46]">
                    {line.recommendedModel.name} (
                    {formatUsd(line.optimizedWithMeterlineCost)}/mo)
                  </span>
                </p>
                <p className="mt-1.5 text-sm text-[#52525B]">{line.reason}</p>
                {line.qualityNote && (
                  <p className="mt-1.5 font-mono text-xs text-[#B45309]">
                    Note: {line.qualityNote}
                  </p>
                )}
              </div>

              <div className="text-left sm:text-right">
                <p className="font-mono text-xs uppercase text-[#52525B]">
                  Line Savings
                </p>
                <p className="font-mono text-lg font-semibold tabular-nums text-[#065F46]">
                  {formatUsd(line.totalMonthlySavings)}/mo
                </p>
                {line.routingAssumedSplit > 0 && line.routingTargetModel && (
                  <p className="mt-0.5 font-mono text-xs text-[#52525B]">
                    Routing split: {Math.round(line.routingAssumedSplit * 100)}%
                    to {line.routingTargetModel.name}
                  </p>
                )}
              </div>
            </div>

            {line.routingAssumedSplit > 0 && (
              <p className="mt-3 border-l-2 border-[#D4D4D8] pl-3 text-xs text-[#52525B]">
                <strong className="text-[#09090B]">Routing assumption:</strong>{" "}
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
                  {line.topAlternatives.map((alt) => (
                    <tr key={alt.modelId}>
                      <td className="py-2.5 pr-3 font-medium text-[#09090B]">
                        {alt.name}
                        <span className="ml-1.5 font-normal text-[#52525B]">
                          ({alt.providerLabel})
                        </span>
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
