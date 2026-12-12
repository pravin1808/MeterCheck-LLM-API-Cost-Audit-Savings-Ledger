import { z } from "zod";
import { MODEL_BY_ID } from "@/lib/cost-engine";

export const MAX_INTAKE_DESCRIPTION_CHARS = 1500;

export const TASK_TYPE_ENUM = z.enum([
  "chat",
  "classification_extraction",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic_multi_step",
]);

export const QUALITY_REQUIREMENT_ENUM = z.enum([
  "must_stay_frontier",
  "good_enough",
  "cheapest_that_works",
]);

export const INFERRED_FIELD_ENUM = z.enum([
  "currentModelId",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "qualityRequirement",
  "repeatedPrefixShare",
  "batchEligibleShare",
]);

export type InferredFieldName = z.infer<typeof INFERRED_FIELD_ENUM>;

export const ExtractedWorkloadLineSchema = z.object({
  label: z.string().trim().min(1).max(80),
  currentModelId: z
    .string()
    .trim()
    .refine((id) => Boolean(MODEL_BY_ID[id]), {
      message: "currentModelId must exist in MeterCheck model catalog",
    }),
  requestsPerMonth: z.number().int().min(1).max(1_000_000_000),
  avgInputTokens: z.number().int().min(1).max(1_000_000),
  avgOutputTokens: z.number().int().min(1).max(500_000),
  taskType: TASK_TYPE_ENUM,
  qualityRequirement: QUALITY_REQUIREMENT_ENUM,
  repeatedPrefixShare: z.number().min(0).max(1),
  batchEligibleShare: z.number().min(0).max(1),
  inferredFields: z.array(INFERRED_FIELD_ENUM).default([]),
});

export const IntakeOutputSchema = z.object({
  lines: z.array(ExtractedWorkloadLineSchema).min(1).max(10),
  assumptionsNote: z.string().trim().max(400).optional(),
});

export type ExtractedWorkloadLine = z.infer<typeof ExtractedWorkloadLineSchema>;
export type IntakeOutput = z.infer<typeof IntakeOutputSchema>;

export const IntakeRequestSchema = z.object({
  description: z
    .string()
    .trim()
    .min(10, "Please enter at least 10 characters describing your workload.")
    .max(
      MAX_INTAKE_DESCRIPTION_CHARS,
      `Description must be ${MAX_INTAKE_DESCRIPTION_CHARS} characters or fewer.`,
    ),
});

export type ParseIntakeResult =
  | { ok: true; data: IntakeOutput }
  | {
      ok: false;
      errorCode: "empty_response" | "invalid_json" | "schema_mismatch";
      message: string;
    };

function stripMarkdownCodeFences(rawText: string): string {
  const trimmed = rawText.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenceMatch ? fenceMatch[1].trim() : trimmed;
}

/**
 * Parses and strictly validates raw LLM JSON output against IntakeOutputSchema.
 * Never throws; returns a structured failure so the UI falls back to the manual form.
 */
export function parseIntakeJsonResponse(rawText: string): ParseIntakeResult {
  const cleaned = stripMarkdownCodeFences(rawText);
  if (!cleaned) {
    return {
      ok: false,
      errorCode: "empty_response",
      message: "LLM returned an empty response. Switched to manual entry.",
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(cleaned);
  } catch {
    return {
      ok: false,
      errorCode: "invalid_json",
      message:
        "Could not parse structured JSON from AI intake. Switched to manual entry.",
    };
  }

  const validation = IntakeOutputSchema.safeParse(parsedJson);
  if (!validation.success) {
    return {
      ok: false,
      errorCode: "schema_mismatch",
      message:
        "AI intake output failed schema validation. Switched to manual entry.",
    };
  }

  return {
    ok: true,
    data: validation.data,
  };
}
