import { NextResponse } from "next/server";
import {
  enforceScopedIpRateLimit,
  reconcileGlobalDailyLlmBudget,
  reserveGlobalDailyLlmBudget,
} from "@/lib/db/guardrails-store";
import {
  ESTIMATED_WORST_CASE_CALL_USD,
  IP_BURST_MAX_REQUESTS,
  IP_HOURLY_MAX_REQUESTS,
} from "@/lib/intake/guardrails";
import { runPlainEnglishIntake } from "@/lib/intake/provider";
import { IntakeRequestSchema } from "@/lib/intake/schema";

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
      {
        ok: false,
        fallbackToManual: true,
        errorCode: "invalid_request",
        message: "Invalid request payload. Use the manual form below.",
      },
      { status: 400 },
    );
  }

  const parsedInput = IntakeRequestSchema.safeParse(body);
  if (!parsedInput.success) {
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: false,
        errorCode: "validation_error",
        message:
          parsedInput.error.issues[0]?.message ??
          "Description must be between 10 and 1,500 characters.",
      },
      { status: 400 },
    );
  }

  const ip = getClientIp(request);

  const burstCheck = await enforceScopedIpRateLimit(
    "intake_min",
    ip,
    IP_BURST_MAX_REQUESTS,
    60,
  );
  if (!burstCheck.allowed) {
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        errorCode: "rate_limited",
        message: burstCheck.message,
      },
      {
        status: 429,
        headers: { "Retry-After": String(burstCheck.retryAfterSeconds) },
      },
    );
  }

  const hourlyCheck = await enforceScopedIpRateLimit(
    "intake_hour",
    ip,
    IP_HOURLY_MAX_REQUESTS,
    3600,
  );
  if (!hourlyCheck.allowed) {
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        errorCode: "rate_limited",
        message: hourlyCheck.message,
      },
      {
        status: 429,
        headers: { "Retry-After": String(hourlyCheck.retryAfterSeconds) },
      },
    );
  }

  const budget = await reserveGlobalDailyLlmBudget(
    ESTIMATED_WORST_CASE_CALL_USD,
  );
  if (!budget.allowed) {
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        errorCode: "daily_cap_reached",
        message: budget.message,
      },
      { status: 503 },
    );
  }

  const result = await runPlainEnglishIntake(parsedInput.data.description);
  await reconcileGlobalDailyLlmBudget(
    budget.reservedUsd,
    result.actualCostUsd,
    budget.dateKey,
  );

  if (!result.ok) {
    const status = result.errorCode === "ai_unavailable" ? 503 : 502;
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        errorCode: result.errorCode,
        message: result.message,
      },
      { status },
    );
  }

  return NextResponse.json({
    ok: true,
    provider: result.provider,
    data: result.data,
  });
}
