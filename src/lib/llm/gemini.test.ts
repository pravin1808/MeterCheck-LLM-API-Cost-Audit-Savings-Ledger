import { afterEach, describe, expect, it, vi } from "vitest";
import { callGeminiWithFallback } from "./gemini";

describe("callGeminiWithFallback", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("falls back to the next model when the primary returns HTTP 503", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { message: "Overloaded" } }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    { text: "internal reasoning", thought: true },
                    { text: '{"ok":true}' },
                  ],
                },
              },
            ],
            usageMetadata: {
              promptTokenCount: 100,
              candidatesTokenCount: 20,
            },
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        ),
      );

    const result = await callGeminiWithFallback({
      apiKey: "test-key",
      models: ["gemini-3.5-flash-lite", "gemini-flash-lite-latest"],
      systemPrompt: "Return JSON.",
      userPrompt: "Test workload",
      temperature: 0.1,
      maxOutputTokens: 400,
      responseMimeType: "application/json",
      timeoutMs: 5000,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.modelUsed).toBe("gemini-flash-lite-latest");
      expect(result.text).toBe('{"ok":true}');
    }
  });

  it("retries after an AbortError timeout and disables thinkingBudget on non-lite fallback", async () => {
    const abortErr = new Error("Timed out");
    abortErr.name = "AbortError";

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValueOnce(abortErr)
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: "Billing" }] } }],
            usageMetadata: { promptTokenCount: 50, candidatesTokenCount: 5 },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

    const result = await callGeminiWithFallback({
      apiKey: "test-key",
      models: ["gemini-3.5-flash-lite", "gemini-3.5-flash"],
      systemPrompt: "Classify.",
      userPrompt: "Charged twice",
      temperature: 0.2,
      maxOutputTokens: 200,
      timeoutMs: 2000,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const secondBody = JSON.parse(
      String(fetchMock.mock.calls[1]?.[1]?.body),
    ) as { generationConfig?: { thinkingConfig?: { thinkingBudget: number } } };
    expect(secondBody.generationConfig?.thinkingConfig?.thinkingBudget).toBe(0);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.modelUsed).toBe("gemini-3.5-flash");
      expect(result.text).toBe("Billing");
    }
  });

  it("stops immediately on HTTP 403 auth error without wasted retries", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("Forbidden", { status: 403 }));

    const result = await callGeminiWithFallback({
      apiKey: "bad-key",
      models: ["gemini-3.5-flash-lite", "gemini-flash-lite-latest"],
      systemPrompt: "Classify.",
      userPrompt: "Test",
      temperature: 0.2,
      maxOutputTokens: 200,
      timeoutMs: 2000,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errorCode).toBe("upstream_error");
    }
  });

  it("stops retrying once totalBudgetMs is exhausted", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(
        () =>
          new Promise((resolve) =>
            setTimeout(() => resolve(new Response("Busy", { status: 503 })), 75),
          ),
      );

    const result = await callGeminiWithFallback({
      apiKey: "test-key",
      models: ["gemini-3.5-flash-lite", "gemini-flash-lite-latest"],
      systemPrompt: "Classify.",
      userPrompt: "Test",
      temperature: 0.2,
      maxOutputTokens: 200,
      timeoutMs: 550,
      totalBudgetMs: 550,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errorCode).toBe("timeout");
    }
  });
});
