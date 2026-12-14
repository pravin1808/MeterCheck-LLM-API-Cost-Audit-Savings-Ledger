import { afterEach, describe, expect, it } from "vitest";
import { resetScopedBucketsForTesting } from "@/lib/db/guardrails-store";
import { resetGuardrailsForTesting } from "@/lib/intake/guardrails";
import { SPOT_CHECK_HOURLY_MAX } from "@/lib/spot-check/runner";
import { POST } from "./route";

describe("POST /api/spot-check route", () => {
  const originalDbUrl = process.env.DATABASE_URL;
  const originalGemini = process.env.GEMINI_API_KEY;

  afterEach(() => {
    resetScopedBucketsForTesting();
    resetGuardrailsForTesting();
    if (originalDbUrl) {
      process.env.DATABASE_URL = originalDbUrl;
    } else {
      delete process.env.DATABASE_URL;
    }
    if (originalGemini) {
      process.env.GEMINI_API_KEY = originalGemini;
    } else {
      delete process.env.GEMINI_API_KEY;
    }
  });

  it("rejects prompts exceeding 400 characters with HTTP 400", async () => {
    const req = new Request("http://localhost:3000/api/spot-check", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-real-ip": "198.51.100.50" },
      body: JSON.stringify({ prompt: "a".repeat(420) }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("returns HTTP 503 cleanly when GEMINI_API_KEY is missing", async () => {
    delete process.env.DATABASE_URL;
    delete process.env.GEMINI_API_KEY;

    const req = new Request("http://localhost:3000/api/spot-check", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-real-ip": "198.51.100.51" },
      body: JSON.stringify({
        prompt: "Classify this support ticket: My card was charged twice yesterday.",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(503);
  });

  it("enforces per-IP hourly spot-check cap without blocking other IPs", async () => {
    delete process.env.DATABASE_URL;
    delete process.env.GEMINI_API_KEY;

    for (let i = 0; i < SPOT_CHECK_HOURLY_MAX; i++) {
      const req = new Request("http://localhost:3000/api/spot-check", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-real-ip": "198.51.100.52" },
        body: JSON.stringify({
          prompt: "Summarize this sentence: Our Q4 inference costs rose 40 percent.",
        }),
      });
      const res = await POST(req);
      expect(res.status).toBe(503); // Passed rate limit, reached missing-key guard
    }

    const blockedReq = new Request("http://localhost:3000/api/spot-check", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-real-ip": "198.51.100.52" },
      body: JSON.stringify({
        prompt: "Summarize this sentence: Our Q4 inference costs rose 40 percent.",
      }),
    });
    const blockedRes = await POST(blockedReq);
    expect(blockedRes.status).toBe(429);

    // Different IP stays unaffected
    const otherIpReq = new Request("http://localhost:3000/api/spot-check", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-real-ip": "198.51.100.53" },
      body: JSON.stringify({
        prompt: "Summarize this sentence: Our Q4 inference costs rose 40 percent.",
      }),
    });
    const otherIpRes = await POST(otherIpReq);
    expect(otherIpRes.status).toBe(503);
  });
});
