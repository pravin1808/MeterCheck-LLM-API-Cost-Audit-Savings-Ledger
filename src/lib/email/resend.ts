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

export async function sendReportEmail(params: {
  to: string;
  publicUrl: string;
  report: CostReport;
}): Promise<SendReportEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim() || "reports@meterchec.me";

  if (!apiKey) {
    return {
      sent: false,
      statusMessage:
        "Report saved cleanly, but transactional email is disabled until RESEND_API_KEY is configured.",
    };
  }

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
        <a href="${params.publicUrl}" style="display:inline-block;background:#065F46;color:#FFFFFF;text-decoration:none;padding:10px 18px;font-size:14px;font-weight:600;">
          View &amp; Share Public Report →
        </a>
      </p>
      <p style="font-size:12px;color:#52525B;margin:0;">
        Privacy note: Your email and company name are stripped from the public report link (${params.publicUrl}).
      </p>
    </div>
  `;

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
        subject,
        html,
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
        statusMessage: `Report saved, but email delivery failed${detail}.`,
      };
    }

    return {
      sent: true,
      statusMessage: `Report link emailed to ${params.to}.`,
    };
  } catch {
    return {
      sent: false,
      statusMessage:
        "Report saved, but could not reach Resend email service right now.",
    };
  }
}
