import { afterEach, describe, expect, it } from "vitest";
import { POST } from "./route";

describe("POST /api/reports route", () => {
  const originalDbUrl = process.env.DATABASE_URL;

  afterEach(() => {
    if (originalDbUrl) {
      process.env.DATABASE_URL = originalDbUrl;
    } else {
      delete process.env.DATABASE_URL;
    }
  });

  it("rejects invalid email addresses with HTTP 400", async () => {
    const req = new Request("http://localhost:3000/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-real-ip": "198.51.100.30" },
      body: JSON.stringify({
        email: "not-an-email",
        lines: [
          {
            id: "line-1",
            label: "Support Chat",
            currentModelId: "gpt-6.3-astra",
            requestsPerMonth: 10_000,
            avgInputTokens: 1_500,
            avgOutputTokens: 300,
            taskType: "chat",
            qualityRequirement: "good_enough",
            repeatedPrefixShare: 0.5,
            batchEligibleShare: 0,
          },
        ],
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("returns 503 cleanly when database is unconfigured", async () => {
    delete process.env.DATABASE_URL;

    const req = new Request("http://localhost:3000/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-real-ip": "198.51.100.31" },
      body: JSON.stringify({
        email: "founder@example.com",
        companyName: "Acme AI",
        lines: [
          {
            id: "line-1",
            label: "Support Chat",
            currentModelId: "gpt-6.3-astra",
            requestsPerMonth: 40_000,
            avgInputTokens: 2_000,
            avgOutputTokens: 300,
            taskType: "chat",
            qualityRequirement: "good_enough",
            repeatedPrefixShare: 0.7,
            batchEligibleShare: 0,
          },
        ],
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(503);
  });
});
