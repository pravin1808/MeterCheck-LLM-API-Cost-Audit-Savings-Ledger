export interface GeminiCallOptions {
  apiKey: string;
  models: string[];
  systemPrompt: string;
  userPrompt: string;
  temperature: number;
  maxOutputTokens: number;
  responseMimeType?: "application/json" | "text/plain";
  timeoutMs: number;
  totalBudgetMs?: number;
  getCostPerAttemptUsd?: (
    model: string,
    promptTokens: number,
    outputTokens: number,
  ) => number;
}

export type GeminiCallResult =
  | {
      ok: true;
      modelUsed: string;
      text: string;
      latencyMs: number;
      totalCostUsd: number;
    }
  | {
      ok: false;
      errorCode: "timeout" | "upstream_error" | "empty_response";
      message: string;
      modelUsed: string;
      latencyMs: number;
      totalCostUsd: number;
    };

interface GeminiApiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
        thought?: boolean;
      }>;
    };
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    thoughtsTokenCount?: number;
  };
}

function shouldDisableThinkingBudget(model: string): boolean {
  return !model.includes("flash-lite");
}

function defaultEstimateUsd(
  model: string,
  promptTokens: number,
  outputTokens: number,
): number {
  const isHybrid = shouldDisableThinkingBudget(model);
  const inRate = isHybrid ? 1.5 : 0.3;
  const outRate = isHybrid ? 7.5 : 2.5;
  return (promptTokens * inRate + outputTokens * outRate) / 1_000_000;
}

function extractTextFromCandidate(payload: GeminiApiResponse): string {
  const parts = payload.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return "";
  return parts
    .filter((part) => !part.thought && typeof part.text === "string")
    .map((part) => part.text ?? "")
    .join("")
    .trim();
}

/**
 * Calls Google Gemini generateContent with ordered model fallback across transient
 * 429/5xx demand spikes, retired endpoints (404), and per-attempt timeouts.
 */
export async function callGeminiWithFallback(
  options: GeminiCallOptions,
): Promise<GeminiCallResult> {
  const totalStart = Date.now();
  const totalBudgetMs = options.totalBudgetMs ?? 18_000;
  let totalCostUsd = 0;
  let lastErrorCode: "timeout" | "upstream_error" | "empty_response" =
    "upstream_error";
  let lastMessage = "AI provider returned an error.";
  let lastStatus: number | null = null;
  let lastModel = options.models[0] ?? "gemini-3.5-flash-lite";

  for (const [attemptIndex, model] of options.models.entries()) {
    const remainingBudgetMs = totalBudgetMs - (Date.now() - totalStart);
    if (attemptIndex > 0 && remainingBudgetMs <= 500) {
      lastErrorCode = "timeout";
      lastMessage = "AI request exceeded time budget across fallbacks.";
      break;
    }

    lastModel = model;
    const attemptTimeoutMs = Math.max(
      250,
      Math.min(options.timeoutMs, remainingBudgetMs),
    );
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), attemptTimeoutMs);

    try {
      const generationConfig: Record<string, unknown> = {
        temperature: options.temperature,
        maxOutputTokens: options.maxOutputTokens,
      };
      if (options.responseMimeType) {
        generationConfig.responseMimeType = options.responseMimeType;
      }
      if (shouldDisableThinkingBudget(model)) {
        generationConfig.thinkingConfig = { thinkingBudget: 0 };
      }

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": options.apiKey,
          },
          signal: controller.signal,
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: options.systemPrompt }],
            },
            contents: [
              {
                role: "user",
                parts: [{ text: options.userPrompt }],
              },
            ],
            generationConfig,
          }),
        },
      );

      if (!response.ok) {
        lastStatus = response.status;
        lastErrorCode = "upstream_error";
        lastMessage = `Provider returned HTTP ${response.status}.`;
        // Auth failures won't succeed on another model with the same key.
        if (response.status === 401 || response.status === 403) {
          break;
        }
        continue;
      }

      const payload = (await response.json()) as GeminiApiResponse;
      const promptTokens = payload.usageMetadata?.promptTokenCount ?? 750;
      const outputTokens =
        (payload.usageMetadata?.candidatesTokenCount ?? 350) +
        (payload.usageMetadata?.thoughtsTokenCount ?? 0);

      const calcCost = options.getCostPerAttemptUsd ?? defaultEstimateUsd;
      totalCostUsd += calcCost(model, promptTokens, outputTokens);

      const text = extractTextFromCandidate(payload);
      if (!text) {
        lastErrorCode = "empty_response";
        lastMessage = "Model returned an empty completion.";
        continue;
      }

      return {
        ok: true,
        modelUsed: model,
        text,
        latencyMs: Date.now() - totalStart,
        totalCostUsd,
      };
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        lastErrorCode = "timeout";
        lastMessage = `Request timed out after ${Math.round(options.timeoutMs / 1000)}s.`;
        totalCostUsd += 0.001;
        continue;
      }
      lastErrorCode = "upstream_error";
      lastMessage = "Could not reach model endpoint.";
      continue;
    } finally {
      clearTimeout(timeout);
    }
  }

  return {
    ok: false,
    errorCode: lastErrorCode,
    message:
      lastStatus === 503
        ? "Model temporarily overloaded (HTTP 503 across fallbacks). Please retry shortly."
        : lastMessage,
    modelUsed: lastModel,
    latencyMs: Date.now() - totalStart,
    totalCostUsd,
  };
}
