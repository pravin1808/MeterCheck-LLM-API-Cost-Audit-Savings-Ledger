import { ImageResponse } from "next/og";
import { getPublicReportById } from "@/lib/db/reports";

export const runtime = "nodejs";

function formatUsd(amount: number): string {
  return `$${amount.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id")?.trim();

  const publicReport = id ? await getPublicReportById(id) : null;

  const currentSpend = publicReport
    ? formatUsd(publicReport.report.totals.currentMonthlySpend)
    : "$5,280";
  const optimizedSpend = publicReport
    ? formatUsd(publicReport.report.totals.optimizedMonthlySpend)
    : "$420";
  const monthlySavings = publicReport
    ? formatUsd(publicReport.report.totals.monthlySavings)
    : "$4,860";
  const annualSavings = publicReport
    ? formatUsd(publicReport.report.totals.annualSavings)
    : "$58,320";

  const pctCut =
    publicReport && publicReport.report.totals.currentMonthlySpend > 0
      ? Math.round(
          (publicReport.report.totals.monthlySavings /
            publicReport.report.totals.currentMonthlySpend) *
            100,
        )
      : 92;

  const lineCount = publicReport ? publicReport.report.lines.length : 2;
  const providersSummary = publicReport
    ? Array.from(
        new Set(publicReport.report.lines.map((l) => l.currentModel.providerLabel)),
      ).join(" · ")
    : "6 Providers Audited · Zero Double-Counting";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#FAFAF9",
          padding: "56px",
          fontFamily: "sans-serif",
          color: "#09090B",
        }}
      >
        {/* Top Ledger Bar */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: "2px solid #09090B",
            paddingBottom: "20px",
          }}
        >
          <div style={{ display: "flex", alignItems: "baseline", gap: "16px" }}>
            <span
              style={{
                fontSize: "34px",
                fontWeight: 700,
                letterSpacing: "-0.02em",
              }}
            >
              MeterCheck
            </span>
            <span style={{ fontSize: "20px", color: "#52525B" }}>
              by Meterline · LLM API Cost Audit
            </span>
          </div>
          <div
            style={{
              display: "flex",
              border: "1px solid #065F46",
              backgroundColor: "#ECFDF5",
              color: "#065F46",
              padding: "8px 16px",
              fontSize: "20px",
              fontWeight: 600,
            }}
          >
            {`-${pctCut}% MONTHLY SPEND`}
          </div>
        </div>

        {/* Main Savings Callout */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            backgroundColor: "#FFFFFF",
            border: "2px solid #E4E4E7",
            padding: "40px",
            gap: "24px",
          }}
        >
          <span
            style={{
              fontSize: "20px",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              color: "#065F46",
              fontWeight: 600,
            }}
          >
            Verified Annual Savings Opportunity
          </span>
          <div style={{ display: "flex", alignItems: "baseline", gap: "20px" }}>
            <span
              style={{
                fontSize: "84px",
                fontWeight: 700,
                color: "#065F46",
                lineHeight: 1,
              }}
            >
              {`${annualSavings}/yr`}
            </span>
            <span style={{ fontSize: "28px", color: "#52525B" }}>
              {`(${monthlySavings}/mo saved)`}
            </span>
          </div>

          <div
            style={{
              display: "flex",
              gap: "24px",
              borderTop: "1px solid #E4E4E7",
              paddingTop: "24px",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
              <span style={{ fontSize: "18px", color: "#52525B" }}>
                CURRENT MONTHLY
              </span>
              <span
                style={{
                  fontSize: "34px",
                  fontWeight: 700,
                  color: "#B91C1C",
                  marginTop: "4px",
                }}
              >
                {currentSpend}
              </span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
              <span style={{ fontSize: "18px", color: "#52525B" }}>
                OPTIMIZED MONTHLY
              </span>
              <span
                style={{
                  fontSize: "34px",
                  fontWeight: 700,
                  color: "#09090B",
                  marginTop: "4px",
                }}
              >
                {optimizedSpend}
              </span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
              <span style={{ fontSize: "18px", color: "#52525B" }}>
                WORKLOADS AUDITED
              </span>
              <span
                style={{
                  fontSize: "34px",
                  fontWeight: 700,
                  color: "#09090B",
                  marginTop: "4px",
                }}
              >
                {`${lineCount} ${lineCount === 1 ? "line" : "lines"}`}
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: "18px",
            color: "#52525B",
          }}
        >
          <span>{providersSummary}</span>
          <span>Public audit · Private email &amp; company stripped</span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    },
  );
}
