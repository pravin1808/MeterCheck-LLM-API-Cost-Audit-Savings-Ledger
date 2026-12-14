import crypto from "node:crypto";
import {
  ESTIMATED_WORST_CASE_CALL_USD,
  MAX_DAILY_LLM_CALLS,
  checkIpRateLimit,
  getConfiguredDailySpendCapUsd,
  getUtcDateKey,
  reconcileDailyLlmBudget,
  reserveDailyLlmBudget,
} from "@/lib/intake/guardrails";
import { getSql } from "./client";
import { ensureSchema } from "./schema";

const memoryNamedBuckets = new Map<string, number[]>();

function hashIp(ip: string): string {
  return crypto.createHash("sha256").update(ip.trim() || "unknown").digest("hex").slice(0, 16);
}

export function resetScopedBucketsForTesting(): void {
  memoryNamedBuckets.clear();
}

function getRateLimitMessage(
  scope: "intake_min" | "intake_hour" | "lead_hour" | "spot_check_hour",
  maxRequests: number,
  windowSeconds: number,
): string {
  if (scope === "lead_hour") {
    return `Rate limit reached (max ${maxRequests} saved reports per hour). Please wait before submitting again.`;
  }
  if (scope === "spot_check_hour") {
    return `Spot-check limit reached (max ${maxRequests} side-by-side prompt runs per hour per IP).`;
  }
  return `Rate limit reached (max ${maxRequests} AI extractions per ${windowSeconds <= 60 ? "minute" : "hour"}). Use the manual form below or retry shortly.`;
}

/**
 * Checks a fixed-window IP rate limit using Neon Postgres when available,
 * falling back cleanly to memory in local test/no-DB environments.
 */
export async function enforceScopedIpRateLimit(
  scope: "intake_min" | "intake_hour" | "lead_hour" | "spot_check_hour",
  ip: string,
  maxRequests: number,
  windowSeconds: number,
): Promise<
  | { allowed: true }
  | { allowed: false; retryAfterSeconds: number; message: string }
> {
  const sql = getSql();
  if (!sql) {
    if (scope === "intake_min" || scope === "intake_hour") {
      return checkIpRateLimit(ip);
    }
    const key = `${scope}:${hashIp(ip)}`;
    const now = Date.now();
    const recent = (memoryNamedBuckets.get(key) ?? []).filter(
      (ts) => now - ts < windowSeconds * 1000,
    );
    if (recent.length >= maxRequests) {
      return {
        allowed: false,
        retryAfterSeconds: windowSeconds,
        message: getRateLimitMessage(scope, maxRequests, windowSeconds),
      };
    }
    recent.push(now);
    memoryNamedBuckets.set(key, recent);
    return { allowed: true };
  }

  await ensureSchema(sql);
  const bucketKey = `${scope}:${hashIp(ip)}`;

  const rows = (await sql`
    INSERT INTO ip_rate_limits (bucket_key, request_count, expires_at)
    VALUES (${bucketKey}, 1, NOW() + (${windowSeconds} * INTERVAL '1 second'))
    ON CONFLICT (bucket_key) DO UPDATE SET
      request_count = CASE
        WHEN ip_rate_limits.expires_at <= NOW() THEN 1
        ELSE ip_rate_limits.request_count + 1
      END,
      expires_at = CASE
        WHEN ip_rate_limits.expires_at <= NOW() THEN NOW() + (${windowSeconds} * INTERVAL '1 second')
        ELSE ip_rate_limits.expires_at
      END
    RETURNING
      request_count,
      GREATEST(1, CEIL(EXTRACT(EPOCH FROM (expires_at - NOW()))))::int AS retry_after
  `) as Array<{ request_count: number; retry_after: number }>;

  const row = rows[0];
  if (row && row.request_count > maxRequests) {
    return {
      allowed: false,
      retryAfterSeconds: row.retry_after || 60,
      message: getRateLimitMessage(scope, maxRequests, windowSeconds),
    };
  }

  return { allowed: true };
}

export async function reserveGlobalDailyLlmBudget(
  estimatedCostUsd = ESTIMATED_WORST_CASE_CALL_USD,
): Promise<
  | { allowed: true; reservedUsd: number; dateKey: string }
  | { allowed: false; message: string }
> {
  const sql = getSql();
  if (!sql) {
    return reserveDailyLlmBudget(estimatedCostUsd);
  }

  await ensureSchema(sql);
  const dateKey = getUtcDateKey(Date.now());
  const capUsd = getConfiguredDailySpendCapUsd();
  const safeEstimate = Math.max(0.001, estimatedCostUsd);

  await sql`
    INSERT INTO llm_daily_usage (date_key, spent_usd, call_count)
    VALUES (${dateKey}, 0, 0)
    ON CONFLICT (date_key) DO NOTHING
  `;

  const updated = (await sql`
    UPDATE llm_daily_usage
    SET
      spent_usd = spent_usd + ${safeEstimate},
      call_count = call_count + 1,
      updated_at = NOW()
    WHERE
      date_key = ${dateKey}
      AND call_count < ${MAX_DAILY_LLM_CALLS}
      AND (spent_usd + ${safeEstimate}) <= ${capUsd}
    RETURNING date_key
  `) as Array<{ date_key: string }>;

  if (updated.length === 0) {
    return {
      allowed: false,
      message:
        "Daily AI intake budget cap has been reached to protect API spend. Enter your workload directly in the manual form below.",
    };
  }

  return {
    allowed: true,
    reservedUsd: safeEstimate,
    dateKey,
  };
}

export async function reconcileGlobalDailyLlmBudget(
  reservedUsd: number,
  actualCostUsd: number,
  dateKey: string,
): Promise<void> {
  const sql = getSql();
  if (!sql) {
    reconcileDailyLlmBudget(reservedUsd, actualCostUsd, dateKey);
    return;
  }

  const delta = Math.max(0, actualCostUsd) - reservedUsd;
  await sql`
    UPDATE llm_daily_usage
    SET
      spent_usd = GREATEST(0, spent_usd + ${delta}),
      updated_at = NOW()
    WHERE date_key = ${dateKey}
  `;
}
