import { calculateCostReport, MODEL_BY_ID } from "@/lib/cost-engine";
import {
  updateRecheckedReport,
  type AlertSubscriptionRow,
} from "@/lib/db/reports";
import { sendPriceAlertEmail } from "@/lib/email/resend";
import {
  DEFAULT_SAVINGS_SHIFT_THRESHOLD_USD,
  detectSavingsShift,
} from "./diff";

export interface RecheckReportItem {
  id: string;
  changed: boolean;
  emailed: boolean;
  headline: string;
  previousOptimizedUsd: number;
  nextOptimizedUsd: number;
}

export interface RecheckSummary {
  checked: number;
  changed: number;
  emailed: number;
  skippedInvalid: number;
  dryRun: boolean;
  details: RecheckReportItem[];
}

export async function runPriceAlertRecheck(params: {
  subscriptions: AlertSubscriptionRow[];
  baseUrl: string;
  thresholdUsd?: number;
  dryRun?: boolean;
  sendAlertEmailFn?: typeof sendPriceAlertEmail;
  persistUpdateFn?: typeof updateRecheckedReport;
}): Promise<RecheckSummary> {
  const dryRun = Boolean(params.dryRun);
  const thresholdUsd =
    params.thresholdUsd ?? DEFAULT_SAVINGS_SHIFT_THRESHOLD_USD;
  const sendEmail = params.sendAlertEmailFn ?? sendPriceAlertEmail;
  const persistUpdate = params.persistUpdateFn ?? updateRecheckedReport;
  const normalizedBaseUrl = params.baseUrl.replace(/\/$/, "");

  const details: RecheckReportItem[] = [];
  let checked = 0;
  let changedCount = 0;
  let emailedCount = 0;
  let skippedInvalid = 0;

  for (const sub of params.subscriptions) {
    if (
      !Array.isArray(sub.workload_json) ||
      sub.workload_json.length === 0 ||
      sub.workload_json.some((line) => !MODEL_BY_ID[line.currentModelId])
    ) {
      skippedInvalid += 1;
      continue;
    }

    let nextReport;
    try {
      nextReport = calculateCostReport(sub.workload_json);
    } catch {
      skippedInvalid += 1;
      continue;
    }

    checked += 1;
    const diff = detectSavingsShift(sub.report_json, nextReport, thresholdUsd);

    let emailed = false;
    if (diff.changed) {
      changedCount += 1;
      if (!dryRun) {
        const publicUrl = `${normalizedBaseUrl}/r/${encodeURIComponent(sub.id)}`;
        const emailResult = await sendEmail({
          to: sub.email,
          publicUrl,
          diff,
          nextReport,
        });
        emailed = emailResult.sent;
        if (emailed) {
          emailedCount += 1;
        }
      }
    }

    if (!dryRun) {
      await persistUpdate({
        id: sub.id,
        nextReport,
        alertSent: emailed,
      });
    }

    details.push({
      id: sub.id,
      changed: diff.changed,
      emailed,
      headline: diff.headline,
      previousOptimizedUsd: diff.previousOptimizedUsd,
      nextOptimizedUsd: diff.nextOptimizedUsd,
    });
  }

  return {
    checked,
    changed: changedCount,
    emailed: emailedCount,
    skippedInvalid,
    dryRun,
    details,
  };
}
