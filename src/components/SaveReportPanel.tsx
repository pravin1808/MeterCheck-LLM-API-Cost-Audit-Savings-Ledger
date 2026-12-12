"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import type { CostReport, WorkloadLineInput } from "@/lib/cost-engine";

interface SaveReportPanelProps {
  lines: WorkloadLineInput[];
  report: CostReport;
}

const SPEND_BANDS = [
  "Prefer not to say",
  "Under $500 / month",
  "$500 – $2,000 / month",
  "$2,000 – $10,000 / month",
  "$10,000+ / month",
];

function formatUsd(amount: number): string {
  return `$${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function SaveReportPanel({ lines, report }: SaveReportPanelProps) {
  const { tierClassification, totals } = report;

  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [spendBand, setSpendBand] = useState("Prefer not to say");
  const [wantsPriceAlerts, setWantsPriceAlerts] = useState(
    tierClassification === "already_efficient",
  );
  const [wantsMeterlineCall, setWantsMeterlineCall] = useState(
    tierClassification === "high_savings",
  );

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [savedResult, setSavedResult] = useState<{
    id: string;
    publicPath: string;
    publicUrl: string;
    emailSent: boolean;
    emailStatus: string;
  } | null>(null);

  const headingText =
    tierClassification === "high_savings"
      ? "Save Your Report & Request a Meterline Routing Review"
      : tierClassification === "already_efficient"
        ? "Save Your Stack & Get Price-Drop Alerts"
        : "Save Your Report & Generate a Public Share Link";

  const subText =
    tierClassification === "high_savings"
      ? `Your stack has ${formatUsd(totals.monthlySavings)}/mo in savings (> $1,000/mo). Enter your email to save this audit, receive the link, and optionally schedule a Meterline committed-capacity review.`
      : tierClassification === "already_efficient"
        ? "Your setup is already lean—we won't pitch unnecessary changes. Enter your email to save your baseline or get notified when providers lower token rates."
        : "Enter your email to save this audit, receive a copy in your inbox, and get a sanitized public link (email and company name stripped).";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setSaving(true);

    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          companyName: companyName.trim() || undefined,
          role: role.trim() || undefined,
          spendBand:
            spendBand === "Prefer not to say" ? undefined : spendBand,
          wantsPriceAlerts,
          wantsMeterlineCall,
          lines: lines.map((l) => ({
            id: l.id,
            label: l.label,
            currentModelId: l.currentModelId,
            requestsPerMonth: l.requestsPerMonth,
            avgInputTokens: l.avgInputTokens,
            avgOutputTokens: l.avgOutputTokens,
            taskType: l.taskType,
            qualityRequirement: l.qualityRequirement,
            repeatedPrefixShare: l.repeatedPrefixShare,
            batchEligibleShare: l.batchEligibleShare,
          })),
        }),
      });

      const payload = (await response.json()) as {
        ok: boolean;
        message?: string;
        id?: string;
        publicPath?: string;
        publicUrl?: string;
        emailSent?: boolean;
        emailStatus?: string;
      };

      if (
        !payload.ok ||
        !payload.id ||
        !payload.publicPath ||
        !payload.publicUrl
      ) {
        setErrorMsg(
          payload.message ?? "Could not save report. Please try again.",
        );
        return;
      }

      setSavedResult({
        id: payload.id,
        publicPath: payload.publicPath,
        publicUrl: payload.publicUrl,
        emailSent: Boolean(payload.emailSent),
        emailStatus: payload.emailStatus ?? "Report saved.",
      });
    } catch {
      setErrorMsg("Network error saving report. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCopyShareUrl() {
    if (!savedResult) return;
    const shareUrl = `${window.location.origin}${savedResult.publicPath}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  }

  return (
    <div className="border border-[#E4E4E7] bg-white p-5 sm:p-6">
      <div className="border-b border-[#E4E4E7] pb-4">
        <p className="font-mono text-xs uppercase tracking-wider text-[#065F46]">
          Save &amp; Share Audit
        </p>
        <h3 className="mt-1 text-base font-semibold text-[#09090B]">
          {headingText}
        </h3>
        <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#52525B]">
          {subText}
        </p>
      </div>

      {savedResult ? (
        <div className="mt-5 space-y-5">
          <div className="border border-[#065F46] bg-[#ECFDF5] p-4">
            <p className="font-mono text-xs font-semibold uppercase text-[#065F46]">
              Report Saved · #{savedResult.id}
            </p>
            <p className="mt-1 text-xs text-[#09090B]">
              {savedResult.emailStatus}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <code className="flex-1 overflow-x-auto border border-[#D4D4D8] bg-white px-3 py-2 font-mono text-xs text-[#09090B]">
                {savedResult.publicUrl}
              </code>
              <button
                type="button"
                onClick={handleCopyShareUrl}
                className="cursor-pointer border border-[#09090B] bg-[#09090B] px-3.5 py-2 font-mono text-xs font-medium text-white hover:bg-[#27272A]"
              >
                {copied ? "Copied!" : "Copy Share Link"}
              </button>
              <Link
                href={savedResult.publicPath}
                className="border border-[#065F46] bg-white px-3.5 py-2 font-mono text-xs font-medium text-[#065F46] hover:bg-[#FAFAF9]"
              >
                Open Public Report →
              </Link>
            </div>
            <p className="mt-2 font-mono text-[11px] text-[#52525B]">
              Email, company name, and role are automatically stripped from{" "}
              {savedResult.publicPath}.
            </p>
          </div>

          <div className="space-y-2">
            <p className="font-mono text-xs text-[#52525B]">
              Dynamic Social Link Preview (Open Graph / X Card):
            </p>
            <div className="max-w-xl border border-[#E4E4E7] bg-[#FAFAF9] p-2">
              <Image
                src={`/api/og?id=${encodeURIComponent(savedResult.id)}`}
                alt="MeterCheck shareable savings Open Graph card"
                width={1200}
                height={630}
                unoptimized
                className="h-auto w-full border border-[#E4E4E7]"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSavedResult(null)}
            className="cursor-pointer font-mono text-xs text-[#52525B] underline underline-offset-4 hover:text-[#09090B]"
          >
            Save another copy or update email
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="lead-email"
                className="block text-xs font-medium text-[#09090B]"
              >
                Work Email <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="lead-email"
                type="email"
                required
                maxLength={160}
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full border border-[#D4D4D8] bg-[#FAFAF9] px-3 py-2 text-sm text-[#09090B] focus:border-[#09090B] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="lead-company"
                className="block text-xs font-medium text-[#09090B]"
              >
                Company Name{" "}
                <span className="font-normal text-[#52525B]">
                  (Optional · private)
                </span>
              </label>
              <input
                id="lead-company"
                type="text"
                maxLength={100}
                placeholder="Acme AI"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="mt-1 w-full border border-[#D4D4D8] bg-[#FAFAF9] px-3 py-2 text-sm text-[#09090B] focus:border-[#09090B] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="lead-role"
                className="block text-xs font-medium text-[#09090B]"
              >
                Role{" "}
                <span className="font-normal text-[#52525B]">(Optional)</span>
              </label>
              <input
                id="lead-role"
                type="text"
                maxLength={80}
                placeholder="Founder, CTO, Staff Engineer..."
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="mt-1 w-full border border-[#D4D4D8] bg-[#FAFAF9] px-3 py-2 text-sm text-[#09090B] focus:border-[#09090B] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="lead-spend-band"
                className="block text-xs font-medium text-[#09090B]"
              >
                Monthly LLM Spend Band{" "}
                <span className="font-normal text-[#52525B]">(Optional)</span>
              </label>
              <select
                id="lead-spend-band"
                value={spendBand}
                onChange={(e) => setSpendBand(e.target.value)}
                className="mt-1 w-full border border-[#D4D4D8] bg-[#FAFAF9] px-3 py-2 text-sm text-[#09090B] focus:border-[#09090B] focus:bg-white focus:outline-none"
              >
                {SPEND_BANDS.map((band) => (
                  <option key={band} value={band}>
                    {band}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2 border-t border-[#E4E4E7] pt-3 text-xs text-[#09090B]">
            {tierClassification === "high_savings" && (
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={wantsMeterlineCall}
                  onChange={(e) => setWantsMeterlineCall(e.target.checked)}
                  className="h-4 w-4 accent-[#065F46]"
                />
                <span>
                  Offer me a 15-minute Meterline routing &amp; committed-capacity
                  call (for &gt; $1,000/mo savings)
                </span>
              </label>
            )}

            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={wantsPriceAlerts}
                onChange={(e) => setWantsPriceAlerts(e.target.checked)}
                className="h-4 w-4 accent-[#065F46]"
              />
              <span>
                Tell me when AI providers drop prices for my selected models
              </span>
            </label>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="border border-[#B91C1C]/40 bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]"
            >
              {errorMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="font-mono text-[11px] text-[#52525B]">
              Email &amp; company stay private; only models, volumes &amp;
              savings appear on `/r/[id]`.
            </span>
            <button
              type="submit"
              disabled={saving}
              className="cursor-pointer border border-[#065F46] bg-[#065F46] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#047857] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Saving & Creating Link..." : "Save Report & Get Link"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
