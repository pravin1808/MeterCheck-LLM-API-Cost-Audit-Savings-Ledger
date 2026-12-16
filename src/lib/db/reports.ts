import crypto from "node:crypto";
import type { CostReport, WorkloadLineInput } from "@/lib/cost-engine";
import { getSql } from "./client";
import { ensureSchema } from "./schema";

export interface StoredReportRow {
  id: string;
  created_at: string | Date;
  email?: string;
  company_name?: string | null;
  role?: string | null;
  spend_band?: string | null;
  report_json: CostReport;
}

export interface PublicReport {
  id: string;
  createdAt: string;
  report: CostReport;
}

export interface AlertSubscriptionRow {
  id: string;
  email: string;
  workload_json: WorkloadLineInput[];
  report_json: CostReport;
}

export interface SaveReportParams {
  email: string;
  companyName?: string;
  role?: string;
  spendBand?: string;
  wantsPriceAlerts: boolean;
  wantsMeterlineCall: boolean;
  lines: WorkloadLineInput[];
  report: CostReport;
}

export function generatePublicReportId(): string {
  return crypto.randomBytes(6).toString("base64url");
}

/**
 * Strips all private lead metadata (email, companyName, role, spendBand)
 * so public /r/[id] pages and OG cards only expose models, volumes, and savings.
 */
export function toPublicReport(row: StoredReportRow): PublicReport {
  const createdAt =
    row.created_at instanceof Date
      ? row.created_at.toISOString()
      : String(row.created_at);

  return {
    id: row.id,
    createdAt,
    report: row.report_json,
  };
}

export async function saveReport(
  params: SaveReportParams,
): Promise<{ ok: true; publicReport: PublicReport } | { ok: false; message: string }> {
  const sql = getSql();
  if (!sql) {
    return {
      ok: false,
      message: "Database is not configured (missing DATABASE_URL).",
    };
  }

  await ensureSchema(sql);
  const id = generatePublicReportId();

  const rows = (await sql`
    INSERT INTO reports (
      id,
      email,
      company_name,
      role,
      spend_band,
      wants_price_alerts,
      wants_meterline_call,
      workload_json,
      report_json,
      current_monthly_usd,
      optimized_monthly_usd,
      monthly_savings_usd,
      annual_savings_usd
    )
    VALUES (
      ${id},
      ${params.email},
      ${params.companyName ?? null},
      ${params.role ?? null},
      ${params.spendBand ?? null},
      ${params.wantsPriceAlerts},
      ${params.wantsMeterlineCall},
      ${JSON.stringify(params.lines)}::jsonb,
      ${JSON.stringify(params.report)}::jsonb,
      ${params.report.totals.currentMonthlySpend},
      ${params.report.totals.optimizedMonthlySpend},
      ${params.report.totals.monthlySavings},
      ${params.report.totals.annualSavings}
    )
    RETURNING id, created_at, report_json
  `) as StoredReportRow[];

  const inserted = rows[0];
  if (!inserted) {
    return { ok: false, message: "Failed to persist report in database." };
  }

  return {
    ok: true,
    publicReport: toPublicReport(inserted),
  };
}

export async function getPublicReportById(
  id: string,
): Promise<PublicReport | null> {
  if (!/^[A-Za-z0-9_-]{6,32}$/.test(id)) {
    return null;
  }

  const sql = getSql();
  if (!sql) return null;

  await ensureSchema(sql);
  const rows = (await sql`
    SELECT id, created_at, report_json
    FROM reports
    WHERE id = ${id}
    LIMIT 1
  `) as StoredReportRow[];

  const row = rows[0];
  if (!row) return null;

  return toPublicReport(row);
}

export async function listPriceAlertReports(
  limit = 200,
): Promise<AlertSubscriptionRow[] | null> {
  const sql = getSql();
  if (!sql) return null;

  await ensureSchema(sql);
  const safeLimit = Math.min(Math.max(1, Math.trunc(limit)), 1000);
  const rows = (await sql`
    SELECT id, email, workload_json, report_json
    FROM reports
    WHERE wants_price_alerts = TRUE
    ORDER BY COALESCE(last_checked_at, created_at) ASC
    LIMIT ${safeLimit}
  `) as AlertSubscriptionRow[];

  return rows;
}

export async function updateRecheckedReport(params: {
  id: string;
  nextReport: CostReport;
  alertSent: boolean;
}): Promise<void> {
  const sql = getSql();
  if (!sql) return;

  await ensureSchema(sql);
  if (params.alertSent) {
    await sql`
      UPDATE reports
      SET
        report_json = ${JSON.stringify(params.nextReport)}::jsonb,
        current_monthly_usd = ${params.nextReport.totals.currentMonthlySpend},
        optimized_monthly_usd = ${params.nextReport.totals.optimizedMonthlySpend},
        monthly_savings_usd = ${params.nextReport.totals.monthlySavings},
        annual_savings_usd = ${params.nextReport.totals.annualSavings},
        last_checked_at = NOW(),
        last_alerted_at = NOW()
      WHERE id = ${params.id}
    `;
  } else {
    await sql`
      UPDATE reports
      SET
        report_json = ${JSON.stringify(params.nextReport)}::jsonb,
        current_monthly_usd = ${params.nextReport.totals.currentMonthlySpend},
        optimized_monthly_usd = ${params.nextReport.totals.optimizedMonthlySpend},
        monthly_savings_usd = ${params.nextReport.totals.monthlySavings},
        annual_savings_usd = ${params.nextReport.totals.annualSavings},
        last_checked_at = NOW()
      WHERE id = ${params.id}
    `;
  }
}
