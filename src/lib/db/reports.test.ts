import { describe, expect, it } from "vitest";
import { calculateCostReport } from "@/lib/cost-engine";
import { generatePublicReportId, toPublicReport } from "./reports";

describe("public report privacy projection", () => {
  it("strips email, companyName, role, and spendBand from public report objects", () => {
    const report = calculateCostReport([
      {
        id: "line-1",
        label: "Support Bot",
        currentModelId: "gpt-6.3-astra",
        requestsPerMonth: 40_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 300,
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixShare: 0.7,
        batchEligibleShare: 0,
      },
    ]);

    const publicObj = toPublicReport({
      id: generatePublicReportId(),
      created_at: "2026-12-12T10:00:00.000Z",
      email: "founder@secretcorp.com",
      company_name: "SecretCorp Inc",
      role: "CTO",
      spend_band: "$5k-$20k/mo",
      report_json: report,
    });

    const serialized = JSON.stringify(publicObj);
    expect(serialized).not.toContain("founder@secretcorp.com");
    expect(serialized).not.toContain("SecretCorp Inc");
    expect(serialized).not.toContain("CTO");
    expect(serialized).not.toContain("$5k-$20k/mo");
    expect(publicObj.report.totals.monthlySavings).toBeGreaterThan(0);
    expect(publicObj.id).toMatch(/^[A-Za-z0-9_-]{8}$/);
  });
});
