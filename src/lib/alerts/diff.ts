import type { CostReport } from "@/lib/cost-engine";

export const DEFAULT_SAVINGS_SHIFT_THRESHOLD_USD = 1;

export interface AlertDiffResult {
  changed: boolean;
  previousOptimizedUsd: number;
  nextOptimizedUsd: number;
  previousSavingsUsd: number;
  nextSavingsUsd: number;
  optimizedDeltaUsd: number;
  savingsDeltaUsd: number;
  changedLineLabels: string[];
  headline: string;
}

function roundCents(value: number): number {
  return Math.round(value * 100) / 100;
}

function formatSignedUsd(delta: number): string {
  const abs = Math.abs(delta).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return delta >= 0 ? `+$${abs}` : `-$${abs}`;
}

/**
 * Compares a previously stored CostReport against a freshly computed CostReport
 * to detect meaningful provider rate or recommended-model shifts without alerting on noise.
 */
export function detectSavingsShift(
  previousReport: CostReport,
  nextReport: CostReport,
  thresholdUsd = DEFAULT_SAVINGS_SHIFT_THRESHOLD_USD,
): AlertDiffResult {
  const safeThreshold = Math.max(0.01, thresholdUsd);
  const previousOptimizedUsd = roundCents(
    previousReport.totals.optimizedMonthlySpend,
  );
  const nextOptimizedUsd = roundCents(nextReport.totals.optimizedMonthlySpend);
  const previousSavingsUsd = roundCents(previousReport.totals.monthlySavings);
  const nextSavingsUsd = roundCents(nextReport.totals.monthlySavings);

  const optimizedDeltaUsd = roundCents(nextOptimizedUsd - previousOptimizedUsd);
  const savingsDeltaUsd = roundCents(nextSavingsUsd - previousSavingsUsd);

  const prevById = new Map(
    previousReport.lines.map((line) => [line.lineId, line]),
  );
  const changedLineLabels: string[] = [];

  nextReport.lines.forEach((nextLine, index) => {
    const prevLine =
      prevById.get(nextLine.lineId) ?? previousReport.lines[index];
    if (!prevLine) {
      changedLineLabels.push(
        `${nextLine.label}: added line ($${nextLine.optimizedWithMeterlineCost.toFixed(2)}/mo)`,
      );
      return;
    }

    const modelChanged =
      prevLine.recommendedModel.id !== nextLine.recommendedModel.id;
    const costDelta = Math.abs(
      nextLine.optimizedWithMeterlineCost - prevLine.optimizedWithMeterlineCost,
    );
    const lineSavingsDelta = Math.abs(
      nextLine.totalMonthlySavings - prevLine.totalMonthlySavings,
    );

    if (
      modelChanged ||
      costDelta >= safeThreshold ||
      lineSavingsDelta >= safeThreshold
    ) {
      const modelPart = modelChanged
        ? `${prevLine.recommendedModel.name} -> ${nextLine.recommendedModel.name}`
        : nextLine.recommendedModel.name;
      changedLineLabels.push(
        `${nextLine.label}: ${modelPart} ($${prevLine.optimizedWithMeterlineCost.toFixed(2)} -> $${nextLine.optimizedWithMeterlineCost.toFixed(2)}/mo)`,
      );
    }
  });

  const changed =
    Math.abs(optimizedDeltaUsd) >= safeThreshold ||
    Math.abs(savingsDeltaUsd) >= safeThreshold ||
    changedLineLabels.length > 0;

  let headline = "No material price shift detected.";
  if (changed) {
    if (optimizedDeltaUsd < -safeThreshold) {
      headline = `Optimized monthly spend dropped by ${formatSignedUsd(-optimizedDeltaUsd).replace("+", "")}/mo (monthly savings ${formatSignedUsd(savingsDeltaUsd)}).`;
    } else if (Math.abs(savingsDeltaUsd) >= safeThreshold) {
      headline = `Monthly savings shifted by ${formatSignedUsd(savingsDeltaUsd)} (optimized spend ${formatSignedUsd(optimizedDeltaUsd)}/mo).`;
    } else {
      headline = `Recommended model changed across ${changedLineLabels.length} workload ${changedLineLabels.length === 1 ? "line" : "lines"}.`;
    }
  }

  return {
    changed,
    previousOptimizedUsd,
    nextOptimizedUsd,
    previousSavingsUsd,
    nextSavingsUsd,
    optimizedDeltaUsd,
    savingsDeltaUsd,
    changedLineLabels,
    headline,
  };
}
