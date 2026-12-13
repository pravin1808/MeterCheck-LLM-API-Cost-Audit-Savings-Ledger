import { describe, expect, it } from "vitest";
import {
  SAMPLE_ANTHROPIC_CSV,
  SAMPLE_OPENAI_CSV,
  parseUsageCsv,
} from "./csv";

describe("OpenAI and Anthropic usage CSV importer", () => {
  it("parses multi-day OpenAI CSV exports, scales partial month to 30d, and preserves cache share", () => {
    const res = parseUsageCsv(SAMPLE_OPENAI_CSV);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.sourceFormat).toBe("openai");
    expect(res.distinctDays).toBe(3);
    expect(res.scaledToMonthly).toBe(true);
    expect(res.lines).toHaveLength(2);

    const astraLine = res.lines.find((l) => l.currentModelId === "gpt-6.3-astra");
    expect(astraLine).toBeDefined();
    // 4,200 requests over 3 days * (30/3) = 42,000 requests/mo
    expect(astraLine?.requestsPerMonth).toBe(42_000);
    expect(astraLine?.avgInputTokens).toBe(2_000);
    expect(astraLine?.avgOutputTokens).toBe(350);
    expect(astraLine?.repeatedPrefixShare).toBeGreaterThan(0.25);
  });

  it("parses Anthropic Console CSV exports combining uncached and cache_read_input_tokens", () => {
    const res = parseUsageCsv(SAMPLE_ANTHROPIC_CSV);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.sourceFormat).toBe("anthropic");
    expect(res.distinctDays).toBe(3);
    expect(res.lines).toHaveLength(2);

    const opusLine = res.lines.find((l) => l.currentModelId === "claude-opus-5-5");
    expect(opusLine).toBeDefined();
    // (4.4M + 6.6M + 4.2M + 6.3M) = 21.5M total input / 4,300 reqs = 5,000 tokens/req
    expect(opusLine?.avgInputTokens).toBe(5_000);
    expect(opusLine?.repeatedPrefixShare).toBe(0.6);
  });

  it("maps legacy OpenAI and Anthropic model names and flags inferred fields", () => {
    const legacyCsv = `date,model,requests,input_tokens,output_tokens
2026-12-01,gpt-4o-2024-08-06,500,1000000,150000
2026-12-01,claude-3-5-sonnet-20241022,500,800000,120000`;

    const res = parseUsageCsv(legacyCsv);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.lines.map((l) => l.currentModelId)).toEqual([
      "gpt-6.2-sol",
      "claude-sonnet-5-5",
    ]);
    expect(res.lines[0].inferredFields).toContain("currentModelId");
    expect(res.lines[0].inferredFields).toContain("repeatedPrefixShare");
  });

  it("rejects empty or missing-column CSVs cleanly without throwing", () => {
    const empty = parseUsageCsv("");
    expect(empty.ok).toBe(false);

    const missingCols = parseUsageCsv("foo,bar\n1,2");
    expect(missingCols.ok).toBe(false);
  });
});
