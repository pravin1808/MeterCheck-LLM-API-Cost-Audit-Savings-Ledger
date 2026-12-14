import { ArrowRight } from "lucide-react";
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
      className="space-y-4"
      aria-live="polite"
    >
      {/* Headline Ledger Summary */}
      <div className="overflow-hidden rounded-lg border border-[#CBD5E1] bg-white shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0F172A] px-5 py-3 text-white">
          <div className="flex items-center gap-2.5">
            <h2
              id="results-heading"
              className="font-mono text-xs font-semibold uppercase tracking-wider"
            >
              Cost Audit Ledger
            </h2>
            <span className="rounded border border-white/20 px-2 py-0.5 font-mono text-[11px] text-white/80">
              {lines.length} {lines.length === 1 ? "line" : "lines"}
            </span>
          </div>
          <span className="rounded bg-[#065F46] px-2 py-0.5 font-mono text-xs font-medium text-emerald-100">
            −{pctReduction.toFixed(1)}% monthly spend
          </span>
        </div>

        <div className="grid divide-y divide-[#E2E8F0] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="p-4 sm:p-5">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#475569]">
              Current Monthly
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#BE123C]">
              {formatUsd(totals.currentMonthlySpend)}
            </p>
            <p className="mt-1 text-[11px] text-[#475569]">
              On-demand list rates
            </p>
          </div>

          <div className="p-4 sm:p-5">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#475569]">
              Optimized Monthly
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#0F172A]">
              {formatUsd(totals.optimizedMonthlySpend)}
            </p>
            <p className="mt-1 font-mono text-[11px] tabular-nums text-[#475569]">
              Self-serve: {formatUsd(totals.optimizedSelfServeSpend)}
            </p>
          </div>

          <div className="bg-[#ECFDF5] p-4 sm:p-5">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#065F46]">
              Annual Savings
            </p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#065F46]">
              {formatUsd(totals.annualSavings)}
            </p>
            <p className="mt-1 font-mono text-[11px] font-medium tabular-nums text-[#065F46]">
              {formatUsd(totals.monthlySavings)}/month saved
            </p>
          </div>
        </div>
      </div>

      {/* High-Savings vs Already-Efficient Honesty Banners */}
      {tierClassification === "high_savings" && (
        <div className="rounded-lg border border-[#065F46]/40 bg-[#ECFDF5] p-4 sm:p-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#065F46]">
                High-Savings Stack (&gt; $1,000/mo)
              </p>
              <h3 className="mt-0.5 text-sm font-semibold text-[#0F172A]">
                Capture {formatUsd(totals.monthlySavings)}/mo with Meterline
                routing + committed capacity
              </h3>
              <p className="mt-1 text-xs text-[#334155]">
                Adds{" "}
                <span className="font-mono font-semibold tabular-nums">
                  {formatUsd(totals.levers.meterline)}/mo
                </span>{" "}
                in flat 20% committed discounts beyond self-serve optimizations.
              </p>
            </div>
            {onJumpToSave && (
              <button
                type="button"
                onClick={onJumpToSave}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md bg-[#065F46] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#047857]"
              >
                <span>Save &amp; Book Call</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}

      {tierClassification === "already_efficient" && (
        <div className="rounded-lg border border-[#CBD5E1] bg-white p-4 sm:p-5">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
            Honest Assessment (&lt; $50/mo savings)
          </p>
          <h3 className="mt-0.5 text-sm font-semibold text-[#0F172A]">
            Your stack is already fairly lean.
          </h3>
          <p className="mt-1 text-xs text-[#475569]">
            Estimated savings are under $50/month—switching providers right now
            may not pay back migration effort. Save your stack below for quiet
            price-drop alerts.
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
      <div className="space-y-3">
        <div className="flex items-baseline justify-between gap-2 px-1">
          <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#475569]">
            Per-Line Breakdown &amp; Top 3 Options
          </h3>
          <span className="font-mono text-[11px] text-[#475569]">
            Sorted by effective monthly cost
          </span>
        </div>

        {lines.map((line, index) => (
          <article
            key={line.lineId}
            className="rounded-lg border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E8F0] pb-3.5">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#475569]">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h4 className="text-sm font-semibold text-[#0F172A]">
                    {line.label}
                  </h4>
                  <span className="rounded bg-[#F1F5F9] px-2 py-0.5 font-mono text-[11px] text-[#475569]">
                    {TASK_TYPE_LABELS[line.taskType]}
                  </span>
                </div>

                <p className="font-mono text-xs text-[#0F172A]">
                  <span>
                    {line.currentModel.name} ({formatUsd(line.currentMonthlyCost)}
                    /mo)
                  </span>
                  <span className="mx-1.5 text-[#64748B]" aria-hidden="true">
                    →
                  </span>
                  <span className="font-semibold text-[#065F46]">
                    {line.recommendedModel.name} (
                    {formatUsd(line.optimizedWithMeterlineCost)}/mo)
                  </span>
                </p>

                <p className="text-xs text-[#475569]">{line.reason}</p>

                {line.qualityNote && (
                  <p className="font-mono text-xs text-[#B45309]">
                    Note: {line.qualityNote}
                  </p>
                )}
              </div>

              <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-left sm:text-right">
                <p className="font-mono text-[10px] uppercase text-[#475569]">
                  Line Savings
                </p>
                <p className="font-mono text-base font-semibold tabular-nums text-[#065F46]">
                  {formatUsd(line.totalMonthlySavings)}/mo
                </p>
              </div>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1 border-b border-[#E2E8F0] pb-2.5 font-mono text-[11px] text-[#475569] sm:flex sm:flex-wrap">
              <span>
                Downgrade:{" "}
                <strong className="text-[#0F172A]">
                  −{formatUsd(line.levers.downgrade)}
                </strong>
              </span>
              <span>
                Caching:{" "}
                <strong className="text-[#0F172A]">
                  −{formatUsd(line.levers.caching)}
                </strong>
              </span>
              <span>
                Batch:{" "}
                <strong className="text-[#0F172A]">
                  −{formatUsd(line.levers.batch)}
                </strong>
              </span>
              <span>
                Routing:{" "}
                <strong className="text-[#0F172A]">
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
              <p className="mt-2.5 border-l-2 border-[#CBD5E1] pl-3 text-[11px] text-[#475569]">
                <strong className="text-[#0F172A]">
                  Routing split ({Math.round(line.routingAssumedSplit * 100)}% →{" "}
                  {line.routingTargetModel.name}):
                </strong>{" "}
                {line.routingSplitReason}
              </p>
            )}

            {/* Mobile stacked cards for Top 3 models (prevents horizontal scroll at 375px) */}
            <div className="mt-3 space-y-2 sm:hidden">
              <p className="font-mono text-[11px] font-medium text-[#475569]">
                Top 3 Qualifying Models
              </p>
              {line.topAlternatives.map((alt, altIndex) => (
                <div
                  key={alt.modelId}
                  className={`rounded-md border border-[#E2E8F0] p-3 text-xs ${
                    altIndex === 0 ? "bg-[#ECFDF5]/40" : "bg-[#F8FAFC]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#0F172A]">
                      {alt.name}{" "}
                      <span className="font-normal text-[#475569]">
                        ({alt.providerLabel})
                      </span>
                    </span>
                    {altIndex === 0 && (
                      <span className="rounded border border-[#065F46]/30 bg-[#ECFDF5] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#065F46]">
                        Best
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] tabular-nums">
                    <span className="uppercase text-[#475569]">
                      {alt.qualityTier}
                    </span>
                    <span className="text-[#0F172A]">
                      List {formatUsd(alt.monthlyStandardCost)} →{" "}
                      <strong>{formatUsd(alt.monthlyEffectiveCost)}</strong>
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#475569]">
                    {alt.tradeOff}
                  </p>
                </div>
              ))}
            </div>

            {/* Desktop table */}
            <div className="mt-3 hidden overflow-x-auto sm:block">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] font-mono text-[11px] text-[#475569]">
                    <th className="py-2 pr-3 font-medium">Top 3 Models</th>
                    <th className="py-2 pr-3 font-medium">Tier</th>
                    <th className="py-2 pr-3 text-right font-medium">List</th>
                    <th className="py-2 pr-3 text-right font-medium">
                      Effective
                    </th>
                    <th className="py-2 font-medium">Trade-off</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {line.topAlternatives.map((alt, altIndex) => (
                    <tr
                      key={alt.modelId}
                      className={altIndex === 0 ? "bg-[#ECFDF5]/40" : undefined}
                    >
                      <td className="py-2 pr-3 font-medium text-[#0F172A]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span>{alt.name}</span>
                          <span className="font-normal text-[#475569]">
                            ({alt.providerLabel})
                          </span>
                          {altIndex === 0 && (
                            <span className="rounded border border-[#065F46]/30 bg-[#ECFDF5] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#065F46]">
                              Best
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2 pr-3 font-mono uppercase text-[#475569]">
                        {alt.qualityTier}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono tabular-nums text-[#475569]">
                        {formatUsd(alt.monthlyStandardCost)}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono font-semibold tabular-nums text-[#0F172A]">
                        {formatUsd(alt.monthlyEffectiveCost)}
                      </td>
                      <td className="py-2 text-[11px] text-[#475569]">
                        {alt.tradeOff}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        ))}
      </div>

      {/* Transparent Methodology Footnote */}
      <details className="rounded-lg border border-[#E2E8F0] bg-white p-4">
        <summary className="cursor-pointer font-mono text-xs font-semibold uppercase tracking-wider text-[#0F172A]">
          How the 5-Lever Cascade Works (No Double-Counting)
        </summary>
        <ul className="mt-3 space-y-1.5 text-xs text-[#475569]">
          {report.leverOrderExplanation.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p className="mt-2.5 font-mono text-xs text-[#475569]">
          {report.meterlineDiscountAssumption}
        </p>
      </details>
    </section>
  );
}
