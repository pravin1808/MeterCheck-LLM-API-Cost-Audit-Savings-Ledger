export const HARD_MAX_DAILY_SPEND_USD = 4.5;
export const DEFAULT_DAILY_SPEND_CAP_USD = 4.0;
export const MAX_DAILY_LLM_CALLS = 400;
export const ESTIMATED_WORST_CASE_CALL_USD = 0.01;

export const IP_BURST_WINDOW_MS = 60_000;
export const IP_BURST_MAX_REQUESTS = 3;
export const IP_HOURLY_WINDOW_MS = 3_600_000;
export const IP_HOURLY_MAX_REQUESTS = 12;

interface DailyLedger {
  dateKey: string;
  spentUsd: number;
  callCount: number;
}

interface IpBucket {
  timestamps: number[];
}

const ipBuckets = new Map<string, IpBucket>();
let dailyLedger: DailyLedger = {
  dateKey: getUtcDateKey(Date.now()),
  spentUsd: 0,
  callCount: 0,
};

export function getUtcDateKey(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

export function getConfiguredDailySpendCapUsd(): number {
  const raw = process.env.LLM_DAILY_SPEND_CAP_USD;
  if (!raw) return DEFAULT_DAILY_SPEND_CAP_USD;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_DAILY_SPEND_CAP_USD;
  }
  // Hard ceiling strictly under the $5/day assignment safety limit.
  return Math.min(parsed, HARD_MAX_DAILY_SPEND_USD);
}

export function resetGuardrailsForTesting(): void {
  ipBuckets.clear();
  dailyLedger = {
    dateKey: getUtcDateKey(Date.now()),
    spentUsd: 0,
    callCount: 0,
  };
}

export function checkIpRateLimit(
  ip: string,
  nowMs = Date.now(),
): { allowed: true } | { allowed: false; retryAfterSeconds: number; message: string } {
  const normalizedIp = ip.trim() || "unknown";
  const bucket = ipBuckets.get(normalizedIp) ?? { timestamps: [] };
  const recentHour = bucket.timestamps.filter(
    (ts) => nowMs - ts < IP_HOURLY_WINDOW_MS,
  );
  const recentMinute = recentHour.filter(
    (ts) => nowMs - ts < IP_BURST_WINDOW_MS,
  );

  if (recentMinute.length >= IP_BURST_MAX_REQUESTS) {
    const oldestMinute = recentMinute[0];
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((IP_BURST_WINDOW_MS - (nowMs - oldestMinute)) / 1000),
    );
    ipBuckets.set(normalizedIp, { timestamps: recentHour });
    return {
      allowed: false,
      retryAfterSeconds,
      message: `Rate limit reached (max ${IP_BURST_MAX_REQUESTS} AI extractions per minute). Use the manual form below or retry in ${retryAfterSeconds}s.`,
    };
  }

  if (recentHour.length >= IP_HOURLY_MAX_REQUESTS) {
    const oldestHour = recentHour[0];
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((IP_HOURLY_WINDOW_MS - (nowMs - oldestHour)) / 1000),
    );
    ipBuckets.set(normalizedIp, { timestamps: recentHour });
    return {
      allowed: false,
      retryAfterSeconds,
      message: `Hourly AI extraction limit reached (max ${IP_HOURLY_MAX_REQUESTS}/hour per IP). Use the manual form below directly.`,
    };
  }

  recentHour.push(nowMs);
  ipBuckets.set(normalizedIp, { timestamps: recentHour });
  return { allowed: true };
}

export function reserveDailyLlmBudget(
  estimatedCostUsd = ESTIMATED_WORST_CASE_CALL_USD,
  nowMs = Date.now(),
):
  | { allowed: true; reservedUsd: number; dateKey: string }
  | { allowed: false; message: string } {
  const today = getUtcDateKey(nowMs);
  if (dailyLedger.dateKey !== today) {
    dailyLedger = { dateKey: today, spentUsd: 0, callCount: 0 };
  }

  const capUsd = getConfiguredDailySpendCapUsd();
  const safeEstimate = Math.max(0.001, estimatedCostUsd);

  if (
    dailyLedger.callCount >= MAX_DAILY_LLM_CALLS ||
    dailyLedger.spentUsd + safeEstimate > capUsd
  ) {
    return {
      allowed: false,
      message:
        "Daily AI intake budget cap has been reached to protect API spend. Enter your workload directly in the manual form below.",
    };
  }

  dailyLedger.spentUsd += safeEstimate;
  dailyLedger.callCount += 1;
  return {
    allowed: true,
    reservedUsd: safeEstimate,
    dateKey: today,
  };
}

export function reconcileDailyLlmBudget(
  reservedUsd: number,
  actualCostUsd: number,
  dateKey: string,
): void {
  if (dailyLedger.dateKey !== dateKey) return;
  const safeActual = Math.max(0, actualCostUsd);
  const delta = safeActual - reservedUsd;
  dailyLedger.spentUsd = Math.max(0, dailyLedger.spentUsd + delta);
}

export function getDailyBudgetSnapshot(nowMs = Date.now()): {
  dateKey: string;
  spentUsd: number;
  callCount: number;
  capUsd: number;
} {
  const today = getUtcDateKey(nowMs);
  if (dailyLedger.dateKey !== today) {
    return {
      dateKey: today,
      spentUsd: 0,
      callCount: 0,
      capUsd: getConfiguredDailySpendCapUsd(),
    };
  }
  return {
    ...dailyLedger,
    capUsd: getConfiguredDailySpendCapUsd(),
  };
}
