import { afterEach, describe, expect, it } from "vitest";
import { POST } from "./route";
import { resetGuardrailsForTesting } from "@/lib/intake/guardrails";

describe("POST /api/intake route", () => {
  afterEach(() => {
    resetGuardrailsForTesting();
    delete process.env.GEMINI_API_KEY;
    delete process.env.GROQ_API_KEY;
  });

  it("falls back gracefully to manual entry when AI keys are disabled", async () => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.GROQ_API_KEY;

    const req = new Request("http://localhost:3000/api/intake", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-real-ip": "198.51.100.1" },
      body: JSON.stringify({
        description:
          "We run 40k support chats a month on GPT-4 with a big system prompt.",
      }),
    });

    const res = await POST(req);
    const json = (await res.json()) as {
      ok: boolean;
      fallbackToManual: boolean;
      errorCode: string;
    };

    expect(res.status).toBe(503);
    expect(json.ok).toBe(false);
    expect(json.fallbackToManual).toBe(true);
    expect(json.errorCode).toBe("ai_unavailable");
  });

  it("rejects empty or too-short descriptions with HTTP 400", async () => {
    const req = new Request("http://localhost:3000/api/intake", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-real-ip": "198.51.100.2" },
      body: JSON.stringify({ description: "hi" }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });
});
