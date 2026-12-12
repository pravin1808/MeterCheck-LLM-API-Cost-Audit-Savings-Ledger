import { describe, expect, it } from "vitest";
import { IntakeRequestSchema, parseIntakeJsonResponse } from "./schema";

describe("LLM intake output validation", () => {
  it("accepts valid structured JSON output and preserves inferred field markers", () => {
    const rawLlmJson = JSON.stringify({
      lines: [
        {
          label: "Customer Support Bot",
          currentModelId: "gpt-6.2-sol",
          requestsPerMonth: 40_000,
          avgInputTokens: 2_200,
          avgOutputTokens: 350,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixShare: 0.7,
          batchEligibleShare: 0,
          inferredFields: ["avgInputTokens", "avgOutputTokens"],
        },
        {
          label: "Nightly Ticket Tagger",
          currentModelId: "gpt-6.2-sol",
          requestsPerMonth: 200_000,
          avgInputTokens: 900,
          avgOutputTokens: 80,
          taskType: "classification_extraction",
          qualityRequirement: "cheapest_that_works",
          repeatedPrefixShare: 0.3,
          batchEligibleShare: 1,
          inferredFields: ["currentModelId", "avgInputTokens", "avgOutputTokens"],
        },
      ],
      assumptionsNote: "Mapped GPT-4-class to GPT-6.2 Sol and inferred token averages.",
    });

    const result = parseIntakeJsonResponse(rawLlmJson);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.lines).toHaveLength(2);
      expect(result.data.lines[0].inferredFields).toContain("avgInputTokens");
      expect(result.data.lines[1].batchEligibleShare).toBe(1);
    }
  });

  it("strips markdown code fences if an LLM wraps valid JSON", () => {
    const fenced =
      '```json\n{"lines":[{"label":"RAG Search","currentModelId":"claude-opus-5-5","requestsPerMonth":15000,"avgInputTokens":3000,"avgOutputTokens":400,"taskType":"rag_qa","qualityRequirement":"good_enough","repeatedPrefixShare":0.5,"batchEligibleShare":0,"inferredFields":["avgInputTokens"]}]}\n```';

    const result = parseIntakeJsonResponse(fenced);
    expect(result.ok).toBe(true);
  });

  it("rejects malformed JSON and triggers manual-form fallback", () => {
    const broken = "{ lines: [not valid json";
    const result = parseIntakeJsonResponse(broken);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errorCode).toBe("invalid_json");
    }
  });

  it("rejects unknown model IDs, negative volumes, or out-of-range shares", () => {
    const unknownModelPayload = JSON.stringify({
      lines: [
        {
          label: "Hallucinated Model",
          currentModelId: "gpt-99-mega",
          requestsPerMonth: -500,
          avgInputTokens: 1000,
          avgOutputTokens: 200,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixShare: 1.5,
          batchEligibleShare: 0,
        },
      ],
    });

    const result = parseIntakeJsonResponse(unknownModelPayload);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errorCode).toBe("schema_mismatch");
    }
  });

  it("rejects oversized user descriptions to bound LLM input token cost", () => {
    const tooLong = "x".repeat(1600);
    const parsed = IntakeRequestSchema.safeParse({ description: tooLong });
    expect(parsed.success).toBe(false);
  });
});
