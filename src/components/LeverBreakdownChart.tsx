import type { LeverBreakdown } from "@/lib/cost-engine";

interface LeverBreakdownChartProps {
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
    note: "Right-sizing model tier to task requirement",
  },
  {
    key: "caching",
    label: "2. Prompt Caching",
    color: "#0F766E",
    note: "Real provider cache-read/write rates on repeated prefix",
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
    note: "Easy-request split to economy tier after batch/cache",
  },
  {
    key: "meterline",
    label: "5. Meterline Committed",
    color: "#18181B",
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

  return (
    <div className="border border-[#E4E4E7] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E4E4E7] pb-3">
        <div>
          <h3 className="text-sm font-semibold text-[#09090B]">
            Monthly Savings by Optimization Lever
          </h3>
          <p className="mt-0.5 text-xs text-[#52525B]">
            Applied sequentially so no two levers claim the same dollar twice.
          </p>
        </div>
        <span className="font-mono text-sm font-semibold tabular-nums text-[#065F46]">
          {formatUsd(totalMonthlySavings)}/mo total
        </span>
      </div>

      <div className="mt-5 space-y-3.5" role="img" aria-label="Horizontal bar chart of monthly savings across five optimization levers">
        {LEVER_ROWS.map((row) => {
          const val = levers[row.key];
          const pctOfTotal =
            totalMonthlySavings > 0 ? (val / totalMonthlySavings) * 100 : 0;
          const barWidthPct = val > 0 ? Math.max(2, (val / maxVal) * 100) : 0;

          return (
            <div key={row.key}>
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <div>
                  <span className="font-medium text-[#09090B]">
                    {row.label}
                  </span>
                  <span className="ml-2 hidden text-[#52525B] sm:inline">
                    — {row.note}
                  </span>
                </div>
                <div className="shrink-0 font-mono tabular-nums text-[#09090B]">
                  <span className="font-semibold">{formatUsd(val)}</span>
                  <span className="ml-1.5 text-[#52525B]">
                    ({pctOfTotal.toFixed(0)}%)
                  </span>
                </div>
              </div>
              <div className="mt-1.5 h-3 w-full border border-[#E4E4E7] bg-[#FAFAF9]">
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
