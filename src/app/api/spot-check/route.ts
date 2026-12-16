import { NextResponse } from "next/server";
import {
  enforceScopedIpRateLimit,
  reconcileGlobalDailyLlmBudget,
  reserveGlobalDailyLlmBudget,
} from "@/lib/db/guardrails-store";
import {
  SPOT_CHECK_HOURLY_MAX,
  SPOT_CHECK_WORST_CASE_USD,
  SpotCheckRequestSchema,
  runLiveSpotCheck,
} from "@/lib/spot-check/runner";

export const maxDuration = 30;

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip")?.trim() || "local";
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, message: "Invalid JSON payload." },
      { status: 400 },
    );
  }

  const parsed = SpotCheckRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        message:
          parsed.error.issues[0]?.message ??
          "Prompt must be between 10 and 400 characters.",
      },
      { status: 400 },
    );
  }

  const ip = getClientIp(request);
  const rateLimit = await enforceScopedIpRateLimit(
    "spot_check_hour",
    ip,
    SPOT_CHECK_HOURLY_MAX,
    3600,
  );
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { ok: false, message: rateLimit.message },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      },
    );
  }

  const budget = await reserveGlobalDailyLlmBudget(SPOT_CHECK_WORST_CASE_USD);
  if (!budget.allowed) {
    return NextResponse.json(
      { ok: false, message: budget.message },
      { status: 503 },
    );
  }

  const result = await runLiveSpotCheck(parsed.data.prompt);
  await reconcileGlobalDailyLlmBudget(
    budget.reservedUsd,
    result.totalCostUsd,
    budget.dateKey,
  );

  if (!result.ok) {
    const status = result.errorCode === "ai_unavailable" ? 503 : 502;
    return NextResponse.json(
      { ok: false, message: result.message },
      { status },
    );
  }

  return NextResponse.json({
    ok: true,
    left: result.left,
    right: result.right,
  });
}
