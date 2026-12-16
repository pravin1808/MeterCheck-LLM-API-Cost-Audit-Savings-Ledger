import type { SqlClient } from "./client";

let schemaInitPromise: Promise<void> | null = null;

export async function ensureSchema(sql: SqlClient): Promise<void> {
  if (!schemaInitPromise) {
    schemaInitPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS reports (
          id TEXT PRIMARY KEY,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          email TEXT NOT NULL,
          company_name TEXT,
          role TEXT,
          spend_band TEXT,
          wants_price_alerts BOOLEAN NOT NULL DEFAULT FALSE,
          wants_meterline_call BOOLEAN NOT NULL DEFAULT FALSE,
          workload_json JSONB NOT NULL,
          report_json JSONB NOT NULL,
          current_monthly_usd NUMERIC(12, 2) NOT NULL,
          optimized_monthly_usd NUMERIC(12, 2) NOT NULL,
          monthly_savings_usd NUMERIC(12, 2) NOT NULL,
          annual_savings_usd NUMERIC(12, 2) NOT NULL
        )
      `;

      await sql`
        ALTER TABLE reports
        ADD COLUMN IF NOT EXISTS last_checked_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS last_alerted_at TIMESTAMPTZ
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS llm_daily_usage (
          date_key TEXT PRIMARY KEY,
          spent_usd NUMERIC(10, 6) NOT NULL DEFAULT 0,
          call_count INTEGER NOT NULL DEFAULT 0,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS ip_rate_limits (
          bucket_key TEXT PRIMARY KEY,
          request_count INTEGER NOT NULL DEFAULT 0,
          expires_at TIMESTAMPTZ NOT NULL
        )
      `;
    })().catch((err) => {
      schemaInitPromise = null;
      throw err;
    });
  }

  return schemaInitPromise;
}
