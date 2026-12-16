import type { AlertDiffResult } from "@/lib/alerts/diff";
import type { CostReport } from "@/lib/cost-engine";

export interface SendReportEmailResult {
  sent: boolean;
  statusMessage: string;
}

function formatUsd(amount: number): string {
  return `$${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function sendResendEmail(params: {
  to: string;
  subject: string;
  html: string;
  successMessage: string;
  disabledMessage: string;
  failurePrefix: string;
}): Promise<SendReportEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim() || "reports@meterchec.me";

  if (!apiKey) {
    return {
      sent: false,
      statusMessage: params.disabledMessage,
    };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        html: params.html,
      }),
    });

    if (!response.ok) {
      let detail = "";
      try {
        const errBody = (await response.json()) as { message?: string };
        if (errBody.message) {
          detail = ` (${errBody.message})`;
        }
      } catch {
        // Ignore non-JSON error bodies
      }
      return {
        sent: false,
        statusMessage: `${params.failurePrefix}${detail}.`,
      };
    }

    return {
      sent: true,
      statusMessage: params.successMessage,
    };
  } catch {
    return {
      sent: false,
      statusMessage: `${params.failurePrefix} (could not reach Resend email service).`,
    };
  }
}

export async function sendReportEmail(params: {
  to: string;
  publicUrl: string;
  report: CostReport;
}): Promise<SendReportEmailResult> {
  const { totals, tierClassification } = params.report;
  const subject =
    tierClassification === "already_efficient"
      ? `Your MeterCheck LLM Audit (${formatUsd(totals.monthlySavings)}/mo savings found)`
      : `Your MeterCheck Audit: Save ${formatUsd(totals.annualSavings)}/yr on LLM APIs`;

  const meterlinePitch =
    tierClassification === "high_savings"
      ? `<p style="margin:16px 0;padding:12px;border:1px solid #065F46;background:#ECFDF5;color:#065F46;font-size:14px;">
          <strong>High-savings stack (&gt; $1,000/mo):</strong> Your audit identified ${formatUsd(totals.monthlySavings)}/mo in potential savings, including ${formatUsd(totals.levers.meterline)}/mo from Meterline's flat 20% committed-capacity gateway. Reply to this email if you'd like a 15-minute routing walkthrough.
         </p>`
      : "";

  const safeUrl = escapeHtml(params.publicUrl);
  const html = `
    <div style="font-family:ui-sans-serif,system-ui,-apple-system,sans-serif;max-width:580px;margin:0 auto;padding:24px;color:#09090B;background:#FAFAF9;border:1px solid #E4E4E7;">
      <p style="font-family:ui-monospace,monospace;font-size:12px;color:#065F46;text-transform:uppercase;margin:0 0 8px;">MeterCheck · LLM Cost Audit</p>
      <h1 style="font-size:20px;margin:0 0 12px;">Your audit report is ready</h1>
      <p style="font-size:14px;color:#52525B;line-height:1.5;margin:0 0 16px;">
        Here is your deterministic LLM cost breakdown across model downgrades, prompt caching, 24h batching, complexity routing, and committed capacity.
      </p>
      <div style="background:#FFFFFF;border:1px solid #E4E4E7;padding:16px;margin-bottom:16px;font-family:ui-monospace,monospace;font-size:13px;">
        <div style="margin-bottom:6px;">Current Monthly Spend: <strong>${formatUsd(totals.currentMonthlySpend)}</strong></div>
        <div style="margin-bottom:6px;">Optimized Monthly Spend: <strong>${formatUsd(totals.optimizedMonthlySpend)}</strong></div>
        <div style="color:#065F46;">Estimated Annual Savings: <strong>${formatUsd(totals.annualSavings)}/yr</strong> (${formatUsd(totals.monthlySavings)}/mo)</div>
      </div>
      ${meterlinePitch}
      <p style="margin:20px 0;">
        <a href="${safeUrl}" style="display:inline-block;background:#065F46;color:#FFFFFF;text-decoration:none;padding:10px 18px;font-size:14px;font-weight:600;">
          View &amp; Share Public Report →
        </a>
      </p>
      <p style="font-size:12px;color:#52525B;margin:0;">
        Privacy note: Your email and company name are stripped from the public report link (${safeUrl}).
      </p>
    </div>
  `;

  return sendResendEmail({
    to: params.to,
    subject,
    html,
    successMessage: `Report link emailed to ${params.to}.`,
    disabledMessage:
      "Report saved cleanly, but transactional email is disabled until RESEND_API_KEY is configured.",
    failurePrefix: "Report saved, but email delivery failed",
  });
}

export async function sendPriceAlertEmail(params: {
  to: string;
  publicUrl: string;
  diff: AlertDiffResult;
  nextReport: CostReport;
}): Promise<SendReportEmailResult> {
  const { diff, nextReport } = params;
  const safeUrl = escapeHtml(params.publicUrl);
  const safeHeadline = escapeHtml(diff.headline);
  const lineItems = diff.changedLineLabels
    .map(
      (label) =>
        `<li style="margin-bottom:6px;font-family:ui-monospace,monospace;font-size:12px;color:#0F172A;">${escapeHtml(label)}</li>`,
    )
    .join("");

  const subject = `MeterCheck Price Alert: ${diff.nextSavingsUsd >= 1 ? `Save ${formatUsd(nextReport.totals.annualSavings)}/yr` : "Stack Update"}`;

  const html = `
    <div style="font-family:ui-sans-serif,system-ui,-apple-system,sans-serif;max-width:580px;margin:0 auto;padding:24px;color:#09090B;background:#FAFAF9;border:1px solid #E4E4E7;">
      <p style="font-family:ui-monospace,monospace;font-size:12px;color:#065F46;text-transform:uppercase;margin:0 0 8px;">MeterCheck · Price-Change Alert</p>
      <h1 style="font-size:20px;margin:0 0 10px;">Provider pricing changed for your saved LLM stack</h1>
      <p style="font-size:14px;color:#334155;line-height:1.5;margin:0 0 16px;">${safeHeadline}</p>
      <div style="background:#FFFFFF;border:1px solid #E4E4E7;padding:16px;margin-bottom:16px;font-family:ui-monospace,monospace;font-size:13px;">
        <div style="margin-bottom:6px;">Previous Optimized Spend: <strong>${formatUsd(diff.previousOptimizedUsd)}/mo</strong></div>
        <div style="margin-bottom:6px;">Updated Optimized Spend: <strong style="color:#065F46;">${formatUsd(diff.nextOptimizedUsd)}/mo</strong></div>
        <div>Updated Estimated Savings: <strong style="color:#065F46;">${formatUsd(nextReport.totals.annualSavings)}/yr</strong> (${formatUsd(diff.nextSavingsUsd)}/mo)</div>
      </div>
      ${
        lineItems
          ? `<div style="background:#FFFFFF;border:1px solid #E4E4E7;padding:14px 16px;margin-bottom:16px;">
              <p style="font-family:ui-monospace,monospace;font-size:11px;text-transform:uppercase;color:#475569;margin:0 0 8px;">Changed Workload Lines</p>
              <ul style="margin:0;padding-left:18px;">${lineItems}</ul>
            </div>`
          : ""
      }
      <p style="margin:20px 0;">
        <a href="${safeUrl}" style="display:inline-block;background:#065F46;color:#FFFFFF;text-decoration:none;padding:10px 18px;font-size:14px;font-weight:600;">
          View Updated Audit Ledger →
        </a>
      </p>
      <p style="font-size:12px;color:#52525B;margin:0;">
        You are receiving this alert because you opted into price-drop monitoring on MeterCheck.
      </p>
    </div>
  `;

  return sendResendEmail({
    to: params.to,
    subject,
    html,
    successMessage: `Price-change alert emailed to ${params.to}.`,
    disabledMessage:
      "Alert check ran, but RESEND_API_KEY is not configured to send emails.",
    failurePrefix: "Price-change alert email failed",
  });
}
