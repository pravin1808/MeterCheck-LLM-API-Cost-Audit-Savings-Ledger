import { NextResponse } from "next/server";
import { z } from "zod";
import { MODEL_BY_ID, calculateCostReport } from "@/lib/cost-engine";
import { enforceScopedIpRateLimit } from "@/lib/db/guardrails-store";
import { saveReport } from "@/lib/db/reports";
import { sendReportEmail } from "@/lib/email/resend";
import {
  QUALITY_REQUIREMENT_ENUM,
  TASK_TYPE_ENUM,
} from "@/lib/intake/schema";

const MAX_REPORTS_PER_HOUR_PER_IP = 8;

const SaveReportLineSchema = z.object({
  id: z.string().trim().min(1).max(80),
  label: z.string().trim().min(1).max(80),
  currentModelId: z
    .string()
    .trim()
    .refine((id) => Boolean(MODEL_BY_ID[id]), {
      message: "Invalid model ID in workload line.",
    }),
  requestsPerMonth: z.number().int().min(1).max(1_000_000_000),
  avgInputTokens: z.number().int().min(1).max(1_000_000),
  avgOutputTokens: z.number().int().min(1).max(500_000),
  taskType: TASK_TYPE_ENUM,
  qualityRequirement: QUALITY_REQUIREMENT_ENUM,
  repeatedPrefixShare: z.number().min(0).max(1),
  batchEligibleShare: z.number().min(0).max(1),
});

export const SaveReportRequestSchema = z.object({
  email: z.string().trim().email("Please enter a valid work email address.").max(160),
  companyName: z.string().trim().max(100).optional(),
  role: z.string().trim().max(80).optional(),
  spendBand: z.string().trim().max(60).optional(),
  wantsPriceAlerts: z.boolean().default(false),
  wantsMeterlineCall: z.boolean().default(false),
  lines: z.array(SaveReportLineSchema).min(1).max(10),
});

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip")?.trim() || "local";
}

function getBaseUrl(request: Request): string {
  const envUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (envUrl) return envUrl.replace(/\/$/, "");
  const reqUrl = new URL(request.url);
  return reqUrl.origin;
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

  const parsed = SaveReportRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        message:
          parsed.error.issues[0]?.message ??
          "Please check your email and workload fields.",
      },
      { status: 400 },
    );
  }

  const ip = getClientIp(request);
  const rateLimit = await enforceScopedIpRateLimit(
    "lead_hour",
    ip,
    MAX_REPORTS_PER_HOUR_PER_IP,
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

  // Always recompute cost math deterministically on the server.
  const report = calculateCostReport(parsed.data.lines);
  const saved = await saveReport({
    email: parsed.data.email,
    companyName: parsed.data.companyName || undefined,
    role: parsed.data.role || undefined,
    spendBand: parsed.data.spendBand || undefined,
    wantsPriceAlerts: parsed.data.wantsPriceAlerts,
    wantsMeterlineCall: parsed.data.wantsMeterlineCall,
    lines: parsed.data.lines,
    report,
  });

  if (!saved.ok) {
    return NextResponse.json(
      { ok: false, message: saved.message },
      { status: 503 },
    );
  }

  const baseUrl = getBaseUrl(request);
  const publicPath = `/r/${saved.publicReport.id}`;
  const publicUrl = `${baseUrl}${publicPath}`;

  const emailResult = await sendReportEmail({
    to: parsed.data.email,
    publicUrl,
    report,
  });

  return NextResponse.json({
    ok: true,
    id: saved.publicReport.id,
    publicPath,
    publicUrl,
    emailSent: emailResult.sent,
    emailStatus: emailResult.statusMessage,
  });
}
