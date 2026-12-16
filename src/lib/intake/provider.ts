import { callGeminiWithFallback } from "@/lib/llm/gemini";
import { buildIntakeUserPrompt, INTAKE_SYSTEM_PROMPT } from "./prompt";
import { parseIntakeJsonResponse, type IntakeOutput } from "./schema";

const LLM_TIMEOUT_MS = 7_500;
const LLM_TOTAL_BUDGET_MS = 18_000;
const MAX_OUTPUT_TOKENS = 1_600;

const DEFAULT_GEMINI_INTAKE_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3.6-flash",
  "gemini-3.5-flash",
];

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

async function callGeminiIntake(
  description: string,
  apiKey: string,
): Promise<IntakeLlmResult> {
  const configured = process.env.GEMINI_MODEL?.trim();
  const models = configured ? [configured] : DEFAULT_GEMINI_INTAKE_MODELS;

  const response = await callGeminiWithFallback({
    apiKey,
    models,
    systemPrompt: INTAKE_SYSTEM_PROMPT,
    userPrompt: buildIntakeUserPrompt(description),
    temperature: 0.1,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    responseMimeType: "application/json",
    timeoutMs: LLM_TIMEOUT_MS,
    totalBudgetMs: LLM_TOTAL_BUDGET_MS,
  });

  if (!response.ok) {
    return {
      ok: false,
      errorCode: response.errorCode,
      message:
        response.errorCode === "timeout"
          ? "AI intake timed out across fallbacks. Switched to manual entry."
          : "AI intake provider is temporarily busy. Switched to manual entry.",
      actualCostUsd: response.totalCostUsd,
    };
  }

  const parsed = parseIntakeJsonResponse(response.text);
  if (!parsed.ok) {
    return {
      ok: false,
      errorCode: parsed.errorCode,
      message: parsed.message,
      actualCostUsd: response.totalCostUsd,
    };
  }

  return {
    ok: true,
    data: parsed.data,
    provider: "gemini",
    actualCostUsd: response.totalCostUsd,
  };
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
          "AI intake timed out after 9 seconds. Switched to manual entry.",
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
