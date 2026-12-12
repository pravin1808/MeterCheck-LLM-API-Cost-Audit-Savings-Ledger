import { afterEach, describe, expect, it } from "vitest";
import {
  IP_BURST_MAX_REQUESTS,
  IP_HOURLY_MAX_REQUESTS,
  checkIpRateLimit,
  getConfiguredDailySpendCapUsd,
  getDailyBudgetSnapshot,
  reconcileDailyLlmBudget,
  reserveDailyLlmBudget,
  resetGuardrailsForTesting,
} from "./guardrails";

describe("AI intake abuse protection and daily spend cap", () => {
  afterEach(() => {
    resetGuardrailsForTesting();
    delete process.env.LLM_DAILY_SPEND_CAP_USD;
  });

  it("enforces per-IP burst and hourly rate limits", () => {
    const t0 = Date.UTC(2026, 11, 12, 10, 0, 0);

    for (let i = 0; i < IP_BURST_MAX_REQUESTS; i++) {
      expect(checkIpRateLimit("203.0.113.10", t0 + i * 1000).allowed).toBe(true);
    }

    const blockedBurst = checkIpRateLimit("203.0.113.10", t0 + 5_000);
    expect(blockedBurst.allowed).toBe(false);

    // Different IP remains unaffected
    expect(checkIpRateLimit("203.0.113.11", t0 + 5_000).allowed).toBe(true);

    // Advance past 1-minute windows until hourly cap hits
    for (let i = IP_BURST_MAX_REQUESTS; i < IP_HOURLY_MAX_REQUESTS; i++) {
      const result = checkIpRateLimit("203.0.113.10", t0 + i * 70_000);
      expect(result.allowed).toBe(true);
    }

    const blockedHour = checkIpRateLimit(
      "203.0.113.10",
      t0 + IP_HOURLY_MAX_REQUESTS * 70_000,
    );
    expect(blockedHour.allowed).toBe(false);
  });

  it("hard-caps daily spend under $5/day regardless of env override and resets on new UTC day", () => {
    process.env.LLM_DAILY_SPEND_CAP_USD = "50.00";
    expect(getConfiguredDailySpendCapUsd()).toBeLessThanOrEqual(4.5);

    const day1 = Date.UTC(2026, 11, 12, 12, 0, 0);
    process.env.LLM_DAILY_SPEND_CAP_USD = "0.02";

    const r1 = reserveDailyLlmBudget(0.01, day1);
    const r2 = reserveDailyLlmBudget(0.01, day1);
    const r3 = reserveDailyLlmBudget(0.01, day1);

    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(false);

    if (r1.allowed) {
      reconcileDailyLlmBudget(r1.reservedUsd, 0.002, r1.dateKey);
      expect(getDailyBudgetSnapshot(day1).spentUsd).toBeCloseTo(0.012, 4);
    }

    // Next UTC day resets budget cleanly
    const day2 = Date.UTC(2026, 11, 13, 0, 1, 0);
    expect(reserveDailyLlmBudget(0.01, day2).allowed).toBe(true);
  });
});
