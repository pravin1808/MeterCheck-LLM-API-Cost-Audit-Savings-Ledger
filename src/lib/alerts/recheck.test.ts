import { describe, expect, it, vi } from "vitest";
import { calculateCostReport, type WorkloadLineInput } from "@/lib/cost-engine";
import type { AlertSubscriptionRow } from "@/lib/db/reports";
import { detectSavingsShift } from "./diff";
import { runPriceAlertRecheck } from "./recheck";

const SAMPLE_LINES: WorkloadLineInput[] = [
  {
    id: "line-1",
    label: "Support Chat Assistant",
    currentModelId: "gpt-6.3-astra",
    requestsPerMonth: 40_000,
    avgInputTokens: 2_200,
    avgOutputTokens: 350,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0.7,
    batchEligibleShare: 0,
  },
];

describe("price-change alert diff engine", () => {
  it("suppresses alerts when savings and recommended models are unchanged", () => {
    const baseline = calculateCostReport(SAMPLE_LINES);
    const identicalNext = structuredClone(baseline);
    identicalNext.totals.optimizedMonthlySpend += 0.25;

    const diff = detectSavingsShift(baseline, identicalNext);

    expect(diff.changed).toBe(false);
    expect(diff.changedLineLabels).toEqual([]);
  });

  it("detects savings shifts when optimized spend drops or recommended model changes", () => {
    const baseline = calculateCostReport(SAMPLE_LINES);
    const simulatedPrevious = structuredClone(baseline);
    simulatedPrevious.totals.optimizedMonthlySpend += 45;
    simulatedPrevious.totals.monthlySavings -= 45;
    simulatedPrevious.lines[0].optimizedWithMeterlineCost += 45;
    simulatedPrevious.lines[0].recommendedModel = {
      ...simulatedPrevious.lines[0].recommendedModel,
      id: "legacy-more-expensive",
      name: "Older Model",
    };

    const diff = detectSavingsShift(simulatedPrevious, baseline);

    expect(diff.changed).toBe(true);
    expect(diff.optimizedDeltaUsd).toBe(-45);
    expect(diff.savingsDeltaUsd).toBe(45);
    expect(diff.changedLineLabels).toHaveLength(1);
    expect(diff.changedLineLabels[0]).toContain("Older Model ->");
  });

  it("emails only subscribers whose savings shifted and skips invalid workloads safely", async () => {
    const currentReport = calculateCostReport(SAMPLE_LINES);
    const stalePreviousReport = structuredClone(currentReport);
    stalePreviousReport.totals.optimizedMonthlySpend += 60;
    stalePreviousReport.totals.monthlySavings -= 60;
    stalePreviousReport.lines[0].optimizedWithMeterlineCost += 60;

    const subscriptions: AlertSubscriptionRow[] = [
      {
        id: "unchanged-1",
        email: "same@example.com",
        workload_json: SAMPLE_LINES,
        report_json: currentReport,
      },
      {
        id: "shifted-2",
        email: "changed@example.com",
        workload_json: SAMPLE_LINES,
        report_json: stalePreviousReport,
      },
      {
        id: "invalid-3",
        email: "corrupt@example.com",
        workload_json: [
          {
            ...SAMPLE_LINES[0],
            currentModelId: "non-existent-retired-model",
          },
        ],
        report_json: currentReport,
      },
    ];

    const sendAlertEmailFn = vi.fn().mockResolvedValue({
      sent: true,
      statusMessage: "Price-change alert emailed.",
    });
    const persistUpdateFn = vi.fn().mockResolvedValue(undefined);

    const summary = await runPriceAlertRecheck({
      subscriptions,
      baseUrl: "https://metercheck.example.com",
      sendAlertEmailFn,
      persistUpdateFn,
    });

    expect(summary.checked).toBe(2);
    expect(summary.changed).toBe(1);
    expect(summary.emailed).toBe(1);
    expect(summary.skippedInvalid).toBe(1);
    expect(sendAlertEmailFn).toHaveBeenCalledTimes(1);
    expect(sendAlertEmailFn.mock.calls[0]?.[0]).toMatchObject({
      to: "changed@example.com",
      publicUrl: "https://metercheck.example.com/r/shifted-2",
    });
    expect(persistUpdateFn).toHaveBeenCalledTimes(2);
  });
});
