import type { LeverBreakdown } from "@/lib/cost-engine";

interface LeverBreakdownChartProps {
  currentMonthlySpend: number;
  optimizedMonthlySpend: number;
  levers: LeverBreakdown;
  totalMonthlySavings: number;
}

const LEVER_ROWS: Array<{
  key: keyof LeverBreakdown;
  label: string;
  color: string;
  note: string;
}> = [
  {
    key: "downgrade",
    label: "1. Model Downgrade",
    color: "#065F46",
    note: "Cheapest qualifying model for the task tier",
  },
  {
    key: "caching",
    label: "2. Prompt Caching",
    color: "#0D9488",
    note: "Real cache-read/write pricing on repeated prefixes",
  },
  {
    key: "batch",
    label: "3. 24h Batch Pricing",
    color: "#0284C7",
    note: "Async discount on remaining post-cache batch share",
  },
  {
    key: "routing",
    label: "4. Complexity Routing",
    color: "#475569",
    note: "Easy-request split to economy model after batch/cache",
  },
  {
    key: "meterline",
    label: "5. Meterline Committed",
    color: "#0F172A",
    note: "Flat 20% off remaining self-serve optimized spend",
  },
];

function formatUsd(amount: number): string {
  return `$${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function LeverBreakdownChart({
  currentMonthlySpend,
  optimizedMonthlySpend,
  levers,
  totalMonthlySavings,
}: LeverBreakdownChartProps) {
  const maxVal = Math.max(
    1,
    levers.downgrade,
    levers.caching,
    levers.batch,
    levers.routing,
    levers.meterline,
  );

  const safeBaseline = Math.max(1, currentMonthlySpend);
  const remainingPct = Math.max(
    0,
    Math.min(100, (optimizedMonthlySpend / safeBaseline) * 100),
  );

  return (
    <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E2E8F0] pb-3">
        <div>
          <h3 className="text-sm font-semibold text-[#0F172A]">
            Spend Waterfall &amp; Lever Attribution
          </h3>
          <p className="mt-0.5 text-xs text-[#475569]">
            Sequential savings order—no two levers claim the same dollar.
          </p>
        </div>
        <span className="font-mono text-sm font-semibold tabular-nums text-[#065F46]">
          −{formatUsd(totalMonthlySavings)}/mo
        </span>
      </div>

      <div className="mt-4 space-y-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
        <div className="flex items-center justify-between font-mono text-xs">
          <span className="text-[#475569]">Current Baseline (100%)</span>
          <span className="font-semibold tabular-nums text-[#0F172A]">
            {formatUsd(currentMonthlySpend)}/mo
          </span>
        </div>
        <div
          className="flex h-4 w-full overflow-hidden rounded border border-[#CBD5E1] bg-white"
          role="img"
          aria-label="Proportional breakdown showing remaining optimized spend versus savings from each lever"
        >
          <div
            style={{ width: `${remainingPct}%`, backgroundColor: "#E2E8F0" }}
            title={`Remaining spend: ${formatUsd(optimizedMonthlySpend)}`}
          />
          {LEVER_ROWS.map((row) => {
            const pct = Math.max(0, (levers[row.key] / safeBaseline) * 100);
            if (pct <= 0) return null;
            return (
              <div
                key={row.key}
                style={{ width: `${pct}%`, backgroundColor: row.color }}
                title={`${row.label}: ${formatUsd(levers[row.key])}`}
              />
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 pt-0.5 font-mono text-[11px] text-[#475569]">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-xs border border-[#CBD5E1] bg-[#E2E8F0]" />
            Remaining ({remainingPct.toFixed(0)}%)
          </span>
          {LEVER_ROWS.map((row) => {
            const val = levers[row.key];
            if (val <= 0) return null;
            return (
              <span key={row.key} className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-xs"
                  style={{ backgroundColor: row.color }}
                />
                {row.label.replace(/^\d+\.\s/, "")}
              </span>
            );
          })}
        </div>
      </div>

      <div
        className="mt-4 space-y-3"
        role="img"
        aria-label="Horizontal bar chart of monthly savings across five optimization levers"
      >
        {LEVER_ROWS.map((row) => {
          const val = levers[row.key];
          const pctOfSavings =
            totalMonthlySavings > 0 ? (val / totalMonthlySavings) * 100 : 0;
          const barWidthPct = val > 0 ? Math.max(1.5, (val / maxVal) * 100) : 0;

          return (
            <div key={row.key}>
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <div>
                  <span className="font-medium text-[#0F172A]">
                    {row.label}
                  </span>
                  <span className="ml-2 hidden text-[#475569] xl:inline">
                    — {row.note}
                  </span>
                </div>
                <div className="shrink-0 font-mono tabular-nums text-[#0F172A]">
                  <span className="font-semibold">{formatUsd(val)}</span>
                  <span className="ml-1.5 text-[#475569]">
                    ({pctOfSavings.toFixed(0)}%)
                  </span>
                </div>
              </div>
              <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                <svg
                  width="100%"
                  height="100%"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <rect
                    x="0"
                    y="0"
                    width={`${barWidthPct}%`}
                    height="100%"
                    fill={row.color}
                  />
                </svg>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
