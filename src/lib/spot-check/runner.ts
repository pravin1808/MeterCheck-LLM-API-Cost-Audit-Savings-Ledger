import { z } from "zod";

export const MAX_SPOT_CHECK_PROMPT_CHARS = 400;
export const SPOT_CHECK_MAX_OUTPUT_TOKENS = 900;
export const SPOT_CHECK_WORST_CASE_USD = 0.015;
export const SPOT_CHECK_HOURLY_MAX = 3;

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

async function runGeminiSingleSpotCheck(params: {
  roleLabel: string;
  modelId: string;
  modelName: string;
  rateLabel: string;
  inRatePer1M: number;
  outRatePer1M: number;
  prompt: string;
  apiKey: string;
}): Promise<SpotCheckModelOutput> {
  const start = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(params.modelId)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": params.apiKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: {
            parts: [
              {
                text: "Respond clearly and concisely in 120 words or fewer.",
              },
            ],
          },
          contents: [{ role: "user", parts: [{ text: params.prompt }] }],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: SPOT_CHECK_MAX_OUTPUT_TOKENS,
          },
        }),
      },
    );

    const latencyMs = Date.now() - start;
    if (!response.ok) {
      return {
        roleLabel: params.roleLabel,
        modelId: params.modelId,
        modelName: params.modelName,
        rateLabel: params.rateLabel,
        ok: false,
        answer: `Provider returned HTTP ${response.status} (transient demand spike).`,
        latencyMs,
        estimatedCostUsd: 0,
      };
    }

    const payload = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
      usageMetadata?: {
        promptTokenCount?: number;
        candidatesTokenCount?: number;
        thoughtsTokenCount?: number;
      };
    };

    const inTokens = payload.usageMetadata?.promptTokenCount ?? 150;
    const outTokens =
      (payload.usageMetadata?.candidatesTokenCount ?? 150) +
      (payload.usageMetadata?.thoughtsTokenCount ?? 0);
    const estimatedCostUsd =
      (inTokens * params.inRatePer1M + outTokens * params.outRatePer1M) /
      1_000_000;

    const text =
      payload.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
    if (!text) {
      return {
        roleLabel: params.roleLabel,
        modelId: params.modelId,
        modelName: params.modelName,
        rateLabel: params.rateLabel,
        ok: false,
        answer: "Model returned an empty completion.",
        latencyMs,
        estimatedCostUsd,
      };
    }

    return {
      roleLabel: params.roleLabel,
      modelId: params.modelId,
      modelName: params.modelName,
      rateLabel: params.rateLabel,
      ok: true,
      answer: text,
      latencyMs,
      estimatedCostUsd,
    };
  } catch (err) {
    const latencyMs = Date.now() - start;
    const isTimeout = err instanceof Error && err.name === "AbortError";
    return {
      roleLabel: params.roleLabel,
      modelId: params.modelId,
      modelName: params.modelName,
      rateLabel: params.rateLabel,
      ok: false,
      answer: isTimeout
        ? "Request timed out after 10s."
        : "Could not reach model endpoint.",
      latencyMs,
      estimatedCostUsd: 0.001,
    };
  } finally {
    clearTimeout(timeout);
  }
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
    runGeminiSingleSpotCheck({
      roleLabel: "Mid-Tier Baseline",
      modelId: "gemini-4-hydrogen",
      modelName: "Gemini 4 Hydrogen",
      rateLabel: "$1.50 / $7.50 per 1M",
      inRatePer1M: 1.5,
      outRatePer1M: 7.5,
      prompt,
      apiKey: geminiKey,
    }),
    runGeminiSingleSpotCheck({
      roleLabel: "Lower-Cost Option",
      modelId: "gemini-3.5-flash-lite",
      modelName: "Gemini 3.5 Flash-Lite",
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
