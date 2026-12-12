import { buildIntakeUserPrompt, INTAKE_SYSTEM_PROMPT } from "./prompt";
import { parseIntakeJsonResponse, type IntakeOutput } from "./schema";

const LLM_TIMEOUT_MS = 8000;
const MAX_OUTPUT_TOKENS = 1600;

export type IntakeLlmResult =
  | {
      ok: true;
      data: IntakeOutput;
      provider: "gemini" | "groq";
      actualCostUsd: number;
    }
  | {
      ok: false;
      errorCode:
        | "ai_unavailable"
        | "timeout"
        | "upstream_error"
        | "empty_response"
        | "invalid_json"
        | "schema_mismatch";
      message: string;
      actualCostUsd: number;
    };

async function callSingleGeminiModel(
  model: string,
  description: string,
  apiKey: string,
): Promise<{ retryable: boolean; result: IntakeLlmResult }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: INTAKE_SYSTEM_PROMPT }],
          },
          contents: [
            {
              role: "user",
              parts: [{ text: buildIntakeUserPrompt(description) }],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: MAX_OUTPUT_TOKENS,
            responseMimeType: "application/json",
          },
        }),
      },
    );

    if (!response.ok) {
      return {
        retryable: response.status === 429 || response.status >= 500,
        result: {
          ok: false,
          errorCode: "upstream_error",
          message:
            "AI intake provider returned an error. Switched to manual entry.",
          actualCostUsd: 0,
        },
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

    const promptTokens = payload.usageMetadata?.promptTokenCount ?? 800;
    const outputTokens =
      (payload.usageMetadata?.candidatesTokenCount ?? 400) +
      (payload.usageMetadata?.thoughtsTokenCount ?? 0);
    // Conservative upper bound covering Gemini 3.5 Flash-Lite & Gemini 4 Hydrogen rates
    const isHydrogen = model.includes("hydrogen");
    const inRate = isHydrogen ? 1.5 : 0.3;
    const outRate = isHydrogen ? 7.5 : 2.5;
    const actualCostUsd =
      (promptTokens * inRate + outputTokens * outRate) / 1_000_000;

    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    const parsed = parseIntakeJsonResponse(rawText);
    if (!parsed.ok) {
      return {
        retryable: false,
        result: {
          ok: false,
          errorCode: parsed.errorCode,
          message: parsed.message,
          actualCostUsd,
        },
      };
    }

    return {
      retryable: false,
      result: {
        ok: true,
        data: parsed.data,
        provider: "gemini",
        actualCostUsd,
      },
    };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return {
        retryable: false,
        result: {
          ok: false,
          errorCode: "timeout",
          message:
            "AI intake timed out after 8 seconds. Switched to manual entry.",
          actualCostUsd: 0.002,
        },
      };
    }
    return {
      retryable: false,
      result: {
        ok: false,
        errorCode: "upstream_error",
        message: "Could not reach AI intake service. Switched to manual entry.",
        actualCostUsd: 0,
      },
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function callGeminiIntake(
  description: string,
  apiKey: string,
): Promise<IntakeLlmResult> {
  const configured = process.env.GEMINI_MODEL?.trim();
  const primaryModel = configured || "gemini-3.5-flash-lite";
  const firstAttempt = await callSingleGeminiModel(
    primaryModel,
    description,
    apiKey,
  );
  if (firstAttempt.result.ok || !firstAttempt.retryable || configured) {
    return firstAttempt.result;
  }

  // Fallback once to Gemini 4 Hydrogen if Flash-Lite hits transient free-tier 429/503.
  const secondAttempt = await callSingleGeminiModel(
    "gemini-4-hydrogen",
    description,
    apiKey,
  );
  return secondAttempt.result;
}

async function callGroqIntake(
  description: string,
  apiKey: string,
): Promise<IntakeLlmResult> {
  const model = process.env.GROQ_MODEL || "openai/gpt-oss-20b";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);

  try {
    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          temperature: 0.1,
          max_tokens: MAX_OUTPUT_TOKENS,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: INTAKE_SYSTEM_PROMPT },
            { role: "user", content: buildIntakeUserPrompt(description) },
          ],
        }),
      },
    );

    if (!response.ok) {
      return {
        ok: false,
        errorCode: "upstream_error",
        message:
          "AI intake provider returned an error. Switched to manual entry.",
        actualCostUsd: 0,
      };
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };

    const promptTokens = payload.usage?.prompt_tokens ?? 800;
    const outputTokens = payload.usage?.completion_tokens ?? 400;
    const actualCostUsd =
      (promptTokens * 0.15 + outputTokens * 0.6) / 1_000_000;

    const rawText = payload.choices?.[0]?.message?.content ?? "";
    const parsed = parseIntakeJsonResponse(rawText);
    if (!parsed.ok) {
      return {
        ok: false,
        errorCode: parsed.errorCode,
        message: parsed.message,
        actualCostUsd,
      };
    }

    return {
      ok: true,
      data: parsed.data,
      provider: "groq",
      actualCostUsd,
    };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return {
        ok: false,
        errorCode: "timeout",
        message:
          "AI intake timed out after 8 seconds. Switched to manual entry.",
        actualCostUsd: 0.002,
      };
    }
    return {
      ok: false,
      errorCode: "upstream_error",
      message: "Could not reach AI intake service. Switched to manual entry.",
      actualCostUsd: 0,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function runPlainEnglishIntake(
  description: string,
): Promise<IntakeLlmResult> {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    const geminiResult = await callGeminiIntake(description, geminiKey);
    if (geminiResult.ok || !process.env.GROQ_API_KEY?.trim()) {
      return geminiResult;
    }
  }

  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (groqKey) {
    return callGroqIntake(description, groqKey);
  }

  return {
    ok: false,
    errorCode: "ai_unavailable",
    message:
      "Plain-English AI intake is currently turned off (no server API key configured). Fill out or load a sample workload manually below.",
    actualCostUsd: 0,
  };
}
