import { describe, expect, it } from "vitest";
import {
  MODEL_CATALOG,
  UnknownModelError,
  analyzeWorkloadLine,
  calculateCostReport,
  classifySavingsTier,
} from "./index";
import type { ProviderId, WorkloadLineInput } from "./types";

describe("cost-engine catalog", () => {
  it("supports all 6 required providers with flagship, mid-tier, and smallest models", () => {
    const requiredProviders: ProviderId[] = [
      "openai",
      "anthropic",
      "google",
      "mistral",
      "deepseek",
      "fireworks",
    ];

    for (const provider of requiredProviders) {
      const models = MODEL_CATALOG.filter((m) => m.provider === provider);
      expect(models.some((m) => m.sizeTier === "flagship")).toBe(true);
      expect(models.some((m) => m.sizeTier === "mid")).toBe(true);
      expect(models.some((m) => m.sizeTier === "small")).toBe(true);
    }
  });

  it("throws UnknownModelError for unknown model IDs", () => {
    const invalidLine: WorkloadLineInput = {
      id: "line-bad",
      label: "Invalid",
      currentModelId: "non-existent-model",
      requestsPerMonth: 10_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 200,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0,
      batchEligibleShare: 0,
    };

    expect(() => analyzeWorkloadLine(invalidLine)).toThrow(UnknownModelError);
  });
});

describe("cost-engine calculations", () => {
  it("computes exact baseline monthly spend from published per-token rates", () => {
    // 40,000 chats * 2,000 input (80M) * $8/1M = $640
    // 40,000 chats *   400 output (16M) * $40/1M = $640
    // Total = $1,280.00
    const line: WorkloadLineInput = {
      id: "support-chat",
      label: "Support Bot",
      currentModelId: "gpt-6.3-astra",
      requestsPerMonth: 40_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 400,
      taskType: "chat",
      qualityRequirement: "must_stay_frontier",
      repeatedPrefixShare: 0,
      batchEligibleShare: 0,
    };

    const result = analyzeWorkloadLine(line);
    expect(result.currentMonthlyCost).toBeCloseTo(1280, 2);
  });

  it("never double-counts levers: caching & batch apply only to the downgraded model and all levers sum exactly to total savings", () => {
    const line: WorkloadLineInput = {
      id: "ticket-tagging",
      label: "Nightly Ticket Tagging",
      currentModelId: "gpt-6.3-astra",
      requestsPerMonth: 200_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 100,
      taskType: "classification_extraction",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0.75,
      batchEligibleShare: 1.0,
    };

    const report = calculateCostReport([line]);
    const analyzed = report.lines[0];

    // Baseline on gpt-6.3-astra: (400M * $8) + (20M * $40) = $3,200 + $800 = $4,000
    expect(report.totals.currentMonthlySpend).toBeCloseTo(4000, 2);

    // Must downgrade to a super-cheap model first (so caching is NOT computed on $8/1M Astra!)
    expect(analyzed.recommendedModel.id).not.toBe("gpt-6.3-astra");
    const postDowngradeCost =
      analyzed.currentMonthlyCost - analyzed.levers.downgrade;

    // Crucial non-double-counting check: caching cannot exceed remaining post-downgrade cost
    expect(analyzed.levers.caching).toBeLessThan(postDowngradeCost);
    expect(analyzed.levers.batch).toBeLessThanOrEqual(
      postDowngradeCost - analyzed.levers.caching + 0.01,
    );

    // Conservation invariant: sum of all 5 levers + final spend === current spend
    const leverSum =
      report.totals.levers.downgrade +
      report.totals.levers.caching +
      report.totals.levers.batch +
      report.totals.levers.routing +
      report.totals.levers.meterline;

    expect(leverSum + report.totals.optimizedMonthlySpend).toBeCloseTo(
      report.totals.currentMonthlySpend,
      1,
    );
    expect(report.totals.monthlySavings).toBeCloseTo(leverSum, 1);
    expect(report.totals.annualSavings).toBeCloseTo(
      report.totals.monthlySavings * 12,
      1,
    );
  });

  it("respects quality guardrails and excludes unsuitable economy models from agentic tasks", () => {
    const frontierAgentLine: WorkloadLineInput = {
      id: "agent-frontier",
      label: "Autonomous Code Agent",
      currentModelId: "gpt-6.3-astra",
      requestsPerMonth: 10_000,
      avgInputTokens: 4_000,
      avgOutputTokens: 1_000,
      taskType: "agentic_multi_step",
      qualityRequirement: "must_stay_frontier",
      repeatedPrefixShare: 0.5,
      batchEligibleShare: 0,
    };

    const frontierResult = analyzeWorkloadLine(frontierAgentLine);
    expect(
      frontierResult.recommendedModel.qualityByTask.agentic_multi_step,
    ).toBe("frontier");
    expect(frontierResult.topAlternatives.length).toBeLessThanOrEqual(3);
    for (const alt of frontierResult.topAlternatives) {
      expect(alt.qualityTier).toBe("frontier");
    }

    const cheapestAgentLine: WorkloadLineInput = {
      ...frontierAgentLine,
      id: "agent-cheapest",
      qualityRequirement: "cheapest_that_works",
    };
    const cheapestResult = analyzeWorkloadLine(cheapestAgentLine);
    expect(
      cheapestResult.recommendedModel.qualityByTask.agentic_multi_step,
    ).not.toBe("unsuitable");
    expect(cheapestResult.recommendedModel.id).not.toBe(
      "nemotron-3.5-lightning-30b",
    );
  });

  it("applies prompt caching only above provider minimum prefix length and skips models without cache discounts", () => {
    const shortPrefixLine: WorkloadLineInput = {
      id: "short-prefix",
      label: "Short Agentic Prompt",
      currentModelId: "gpt-6.3-astra",
      requestsPerMonth: 50_000,
      avgInputTokens: 600, // 600 * 0.5 = 300 tokens < 1,024 OpenAI/Anthropic/Google min
      avgOutputTokens: 200,
      taskType: "agentic_multi_step",
      qualityRequirement: "must_stay_frontier",
      repeatedPrefixShare: 0.5,
      batchEligibleShare: 0,
    };

    const shortResult = analyzeWorkloadLine(shortPrefixLine);
    expect(shortResult.recommendedModel.minCachePrefixTokens).toBe(1024);
    expect(shortResult.levers.caching).toBe(0);

    const noCacheModelLine: WorkloadLineInput = {
      id: "ministral-nocache",
      label: "Output-Heavy Simple Chat",
      currentModelId: "ministral-3-3b",
      requestsPerMonth: 100_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 2_000, // output-heavy keeps ministral-3-3b ($0.10/$0.10) cheaper than nemotron ($0.05/$0.20)
      taskType: "chat",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0.8,
      batchEligibleShare: 0,
    };
    const noCacheResult = analyzeWorkloadLine(noCacheModelLine);
    expect(noCacheResult.recommendedModel.id).toBe("ministral-3-3b");
    expect(noCacheResult.levers.caching).toBe(0);
  });

  it("handles already-efficient low-spend workloads honestly without inventing downgrade savings", () => {
    const tinyLine: WorkloadLineInput = {
      id: "tiny-chat",
      label: "Internal Slack Helper",
      currentModelId: "nemotron-3.5-lightning-30b",
      requestsPerMonth: 5_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 200,
      taskType: "chat",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0,
      batchEligibleShare: 0,
    };

    const report = calculateCostReport([tinyLine]);
    expect(report.lines[0].levers.downgrade).toBe(0);
    expect(report.totals.monthlySavings).toBeLessThan(50);
    expect(report.tierClassification).toBe("already_efficient");
    expect(classifySavingsTier(1200)).toBe("high_savings");
    expect(classifySavingsTier(250)).toBe("moderate_savings");
    expect(classifySavingsTier(25)).toBe("already_efficient");
  });

  it("handles non-stacking batch and caching providers cleanly on Fireworks", () => {
    const fireworksLine: WorkloadLineInput = {
      id: "fw-batch",
      label: "Open-Weight Summariser",
      currentModelId: "glm-5.3-flash",
      requestsPerMonth: 500_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 300,
      taskType: "summarisation",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0.5,
      batchEligibleShare: 0.8,
    };

    const result = analyzeWorkloadLine(fireworksLine);
    expect(result.optimizedWithMeterlineCost).toBeGreaterThan(0);
    expect(result.totalMonthlySavings).toBeLessThan(result.currentMonthlyCost);
  });
});
