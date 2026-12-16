import { afterEach, describe, expect, it } from "vitest";
import { GET, POST } from "./route";

describe("/api/alerts/recheck route", () => {
  const originalDbUrl = process.env.DATABASE_URL;
  const originalCronSecret = process.env.CRON_SECRET;

  afterEach(() => {
    if (originalDbUrl) {
      process.env.DATABASE_URL = originalDbUrl;
    } else {
      delete process.env.DATABASE_URL;
    }
    if (originalCronSecret) {
      process.env.CRON_SECRET = originalCronSecret;
    } else {
      delete process.env.CRON_SECRET;
    }
  });

  it("rejects unauthorized requests with HTTP 401 when CRON_SECRET is set", async () => {
    process.env.CRON_SECRET = "super-secret-cron-token";

    const req = new Request("http://localhost:3000/api/alerts/recheck", {
      method: "GET",
      headers: { Authorization: "Bearer wrong-token" },
    });

    const res = await GET(req);
    expect(res.status).toBe(401);
  });

  it("returns HTTP 503 cleanly when database is unconfigured", async () => {
    delete process.env.DATABASE_URL;
    delete process.env.CRON_SECRET;

    const req = new Request("http://localhost:3000/api/alerts/recheck", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dryRun: true }),
    });

    const res = await POST(req);
    expect(res.status).toBe(503);
  });
});
