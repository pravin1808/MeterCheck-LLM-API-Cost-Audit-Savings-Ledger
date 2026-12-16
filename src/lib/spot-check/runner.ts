import { z } from "zod";
import { callGeminiWithFallback } from "@/lib/llm/gemini";

export const MAX_SPOT_CHECK_PROMPT_CHARS = 400;
export const SPOT_CHECK_MAX_OUTPUT_TOKENS = 900;
export const SPOT_CHECK_WORST_CASE_USD = 0.015;
export const SPOT_CHECK_HOURLY_MAX = 3;

const SPOT_CHECK_TIMEOUT_MS = 6_500;
const SPOT_CHECK_TOTAL_BUDGET_MS = 16_000;
const SPOT_CHECK_SYSTEM_PROMPT =
  "Respond clearly and concisely in 120 words or fewer.";

export const SpotCheckRequestSchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(10, "Please enter at least 10 characters for a meaningful comparison.")
    .max(
      MAX_SPOT_CHECK_PROMPT_CHARS,
      `Spot-check prompt is capped at ${MAX_SPOT_CHECK_PROMPT_CHARS} characters to protect API spend.`,
    ),
});

export interface SpotCheckModelOutput {
  roleLabel: string;
  modelId: string;
  modelName: string;
  rateLabel: string;
  ok: boolean;
  answer: string;
  latencyMs: number;
  estimatedCostUsd: number;
}

export type SpotCheckResult =
  | {
      ok: true;
      left: SpotCheckModelOutput;
      right: SpotCheckModelOutput;
      totalCostUsd: number;
    }
  | {
      ok: false;
      errorCode: "ai_unavailable" | "upstream_error";
      message: string;
      totalCostUsd: number;
    };

async function runSideSpotCheck(params: {
  roleLabel: string;
  models: string[];
  displayName: string;
  rateLabel: string;
  inRatePer1M: number;
  outRatePer1M: number;
  prompt: string;
  apiKey: string;
}): Promise<SpotCheckModelOutput> {
  const result = await callGeminiWithFallback({
    apiKey: params.apiKey,
    models: params.models,
    systemPrompt: SPOT_CHECK_SYSTEM_PROMPT,
    userPrompt: params.prompt,
    temperature: 0.2,
    maxOutputTokens: SPOT_CHECK_MAX_OUTPUT_TOKENS,
    timeoutMs: SPOT_CHECK_TIMEOUT_MS,
    totalBudgetMs: SPOT_CHECK_TOTAL_BUDGET_MS,
    getCostPerAttemptUsd: (_model, inTok, outTok) =>
      (inTok * params.inRatePer1M + outTok * params.outRatePer1M) / 1_000_000,
  });

  if (!result.ok) {
    return {
      roleLabel: params.roleLabel,
      modelId: result.modelUsed,
      modelName: params.displayName,
      rateLabel: params.rateLabel,
      ok: false,
      answer: result.message,
      latencyMs: result.latencyMs,
      estimatedCostUsd: result.totalCostUsd,
    };
  }

  return {
    roleLabel: params.roleLabel,
    modelId: result.modelUsed,
    modelName: params.displayName,
    rateLabel: params.rateLabel,
    ok: true,
    answer: result.text,
    latencyMs: result.latencyMs,
    estimatedCostUsd: result.totalCostUsd,
  };
}

export async function runLiveSpotCheck(
  prompt: string,
): Promise<SpotCheckResult> {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (!geminiKey) {
    return {
      ok: false,
      errorCode: "ai_unavailable",
      message:
        "Live spot-check requires a configured GEMINI_API_KEY on the server.",
      totalCostUsd: 0,
    };
  }

  const [left, right] = await Promise.all([
    runSideSpotCheck({
      roleLabel: "Mid-Tier Baseline",
      models: ["gemini-3.5-flash", "gemini-3.6-flash"],
      displayName: "Gemini Mid-Tier Flash",
      rateLabel: "$1.50 / $7.50 ref",
      inRatePer1M: 1.5,
      outRatePer1M: 7.5,
      prompt,
      apiKey: geminiKey,
    }),
    runSideSpotCheck({
      roleLabel: "Lower-Cost Option",
      models: [
        "gemini-3.5-flash-lite",
        "gemini-flash-lite-latest",
        "gemini-3.1-flash-lite",
      ],
      displayName: "Gemini Flash-Lite",
      rateLabel: "$0.30 / $2.50 per 1M",
      inRatePer1M: 0.3,
      outRatePer1M: 2.5,
      prompt,
      apiKey: geminiKey,
    }),
  ]);

  const totalCostUsd = left.estimatedCostUsd + right.estimatedCostUsd;
  if (!left.ok && !right.ok) {
    return {
      ok: false,
      errorCode: "upstream_error",
      message:
        "Both spot-check model endpoints failed to respond. Please try again shortly.",
      totalCostUsd,
    };
  }

  return {
    ok: true,
    left,
    right,
    totalCostUsd,
  };
}
