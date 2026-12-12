import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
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

  return (
    <div className="min-h-screen">
      <header className="border-b border-[#E4E4E7] bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-baseline gap-3">
            <Link
              href="/"
              className="font-mono text-base font-semibold tracking-tight text-[#09090B]"
            >
              MeterCheck
            </Link>
            <span className="text-xs text-[#52525B]">
              Public Shared Audit · #{publicReport.id}
            </span>
          </div>
          <Link
            href="/"
            className="border border-[#09090B] bg-[#09090B] px-3.5 py-1.5 font-mono text-xs font-medium text-white transition-colors hover:bg-[#27272A]"
          >
            Audit Your Own Stack →
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border border-[#E4E4E7] bg-white px-5 py-3 text-xs text-[#52525B]">
          <span>
            <strong className="text-[#09090B]">Sanitized Public View:</strong>{" "}
            Contact email, company name, and role are excluded from shared
            links.
          </span>
          <span className="font-mono">Audited {formattedDate}</span>
        </div>

        <ResultsLedger report={publicReport.report} />

        <div className="border border-[#E4E4E7] bg-white p-6 text-center">
          <h2 className="text-base font-semibold text-[#09090B]">
            Run this audit on your own LLM stack
          </h2>
          <p className="mx-auto mt-1 max-w-lg text-xs text-[#52525B]">
            No login required. Compare 19 models across 6 providers in under 60
            seconds using verified per-token pricing.
          </p>
          <Link
            href="/"
            className="mt-4 inline-block border border-[#065F46] bg-[#065F46] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#047857]"
          >
            Start Free Audit
          </Link>
        </div>
      </main>
    </div>
  );
}
