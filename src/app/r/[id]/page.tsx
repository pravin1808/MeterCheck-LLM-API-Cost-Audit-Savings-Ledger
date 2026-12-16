import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EmbedSnippetBox } from "@/components/EmbedSnippetBox";
import { PublicReportActions } from "@/components/PublicReportActions";
import { ResultsLedger } from "@/components/ResultsLedger";
import { getPublicReportById } from "@/lib/db/reports";

export const dynamic = "force-dynamic";

function formatUsdWhole(amount: number): string {
  return `$${Math.round(amount).toLocaleString("en-US")}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const publicReport = await getPublicReportById(id);

  if (!publicReport) {
    return {
      title: "Report Not Found — MeterCheck",
    };
  }

  const { totals, lines } = publicReport.report;
  const title = `Save ${formatUsdWhole(totals.annualSavings)}/yr on LLM APIs — MeterCheck Audit`;
  const description = `Current spend ${formatUsdWhole(totals.currentMonthlySpend)}/mo → Optimized ${formatUsdWhole(totals.optimizedMonthlySpend)}/mo across ${lines.length} workload ${lines.length === 1 ? "line" : "lines"}.`;
  const ogImageUrl = `/api/og?id=${encodeURIComponent(publicReport.id)}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl],
    },
  };
}

export default async function PublicReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const publicReport = await getPublicReportById(id);

  if (!publicReport) {
    notFound();
  }

  const formattedDate = new Date(publicReport.createdAt).toLocaleDateString(
    "en-US",
    {
      year: "numeric",
      month: "short",
      day: "numeric",
    },
  );

  const providersAudited = Array.from(
    new Set(
      publicReport.report.lines.map((line) => line.currentModel.providerLabel),
    ),
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] print:bg-white">
      <header className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <svg
              width="18"
              height="18"
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden="true"
            >
              <rect width="20" height="20" rx="4" fill="#0F172A" />
              <rect x="4" y="11" width="3" height="5" fill="#10B981" />
              <rect x="8.5" y="7" width="3" height="9" fill="#10B981" />
              <rect x="13" y="4" width="3" height="12" fill="#FFFFFF" />
            </svg>
            <Link
              href="/"
              className="text-[15px] font-semibold tracking-tight text-[#0F172A]"
            >
              MeterCheck
            </Link>
            <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 font-mono text-[11px] text-[#475569]">
              Audit #{publicReport.id}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <PublicReportActions reportId={publicReport.id} />
            <Link
              href="/"
              className="print:hidden rounded-md bg-[#0F172A] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#1E293B]"
            >
              Audit Your Stack →
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6 sm:py-8 print:px-0 print:py-4">
        <div className="flex flex-col justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-white px-5 py-4 text-xs shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:flex-row sm:items-center print:shadow-none">
          <div className="space-y-1">
            <h1 className="text-xs font-semibold uppercase tracking-wide text-[#065F46]">
              Sanitized Public Snapshot · Zero PII Exposed
            </h1>
            <p className="text-[#475569]">
              Contact email, company name, role, and spend band are stripped.
              Only workload structure, token math, and savings appear here.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#334155] sm:shrink-0 sm:flex-col sm:items-end">
            <span className="font-medium">Audited {formattedDate}</span>
            <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-medium text-[#475569]">
              {providersAudited.join(" · ")}
            </span>
          </div>
        </div>

        <ResultsLedger report={publicReport.report} />

        <div className="print:hidden rounded-lg border border-[#E2E8F0] bg-white p-6 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <h2 className="text-base font-semibold text-[#0F172A]">
            Run this audit on your own LLM stack
          </h2>
          <p className="mx-auto mt-1 max-w-lg text-xs text-[#475569]">
            No login required. Compare 19 models across 6 providers in under 60
            seconds using verified per-token pricing.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/"
              className="inline-block rounded-md bg-[#065F46] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#047857]"
            >
              Start Free Audit
            </Link>
            <Link
              href="/embed"
              className="inline-block rounded-md border border-[#CBD5E1] bg-white px-4 py-2.5 text-xs font-medium text-[#0F172A] transition-colors hover:border-[#0F172A] hover:bg-[#F8FAFC]"
            >
              Open Embeddable Calculator →
            </Link>
          </div>
        </div>

        <EmbedSnippetBox />
      </main>
    </div>
  );
}
