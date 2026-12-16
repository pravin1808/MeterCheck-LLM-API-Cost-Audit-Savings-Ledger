import { NextResponse } from "next/server";
import { z } from "zod";
import { runPriceAlertRecheck } from "@/lib/alerts/recheck";
import { listPriceAlertReports } from "@/lib/db/reports";

const RecheckBodySchema = z
  .object({
    dryRun: z.boolean().optional(),
    thresholdUsd: z.number().min(0.01).max(1000).optional(),
    limit: z.number().int().min(1).max(500).optional(),
  })
  .optional();

function getBaseUrl(request: Request): string {
  const envUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (envUrl) return envUrl.replace(/\/$/, "");
  return new URL(request.url).origin;
}

function isAuthorized(request: Request): boolean {
  const configuredSecret = process.env.CRON_SECRET?.trim();
  if (!configuredSecret) {
    return true;
  }
  const authHeader = request.headers.get("authorization")?.trim();
  return authHeader === `Bearer ${configuredSecret}`;
}

async function handleRecheck(
  request: Request,
  options?: { dryRun?: boolean; thresholdUsd?: number; limit?: number },
) {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { ok: false, message: "Unauthorized cron or recheck request." },
      { status: 401 },
    );
  }

  const subscriptions = await listPriceAlertReports(options?.limit ?? 200);
  if (!subscriptions) {
    return NextResponse.json(
      {
        ok: false,
        message: "Database is not configured (missing DATABASE_URL).",
      },
      { status: 503 },
    );
  }

  const summary = await runPriceAlertRecheck({
    subscriptions,
    baseUrl: getBaseUrl(request),
    dryRun: options?.dryRun,
    thresholdUsd: options?.thresholdUsd,
  });

  return NextResponse.json({
    ok: true,
    ...summary,
  });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const dryRun = searchParams.get("dryRun") === "true";
  return handleRecheck(request, { dryRun });
}

export async function POST(request: Request) {
  let rawBody: unknown = undefined;
  const text = await request.text();
  if (text.trim()) {
    try {
      rawBody = JSON.parse(text);
    } catch {
      return NextResponse.json(
        { ok: false, message: "Invalid JSON body." },
        { status: 400 },
      );
    }
  }

  const parsed = RecheckBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        message:
          parsed.error.issues[0]?.message ?? "Invalid recheck parameters.",
      },
      { status: 400 },
    );
  }

  return handleRecheck(request, parsed.data);
}
