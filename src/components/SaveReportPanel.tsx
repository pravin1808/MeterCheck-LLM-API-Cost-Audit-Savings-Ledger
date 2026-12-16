"use client";

import { Check, Copy, ExternalLink, Mail } from "lucide-react";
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
      ? "Save Your Report & Request a Meterline Review"
      : tierClassification === "already_efficient"
        ? "Save Your Stack & Get Price-Drop Alerts"
        : "Save Your Report & Get a Shareable Public Link";

  const subText =
    tierClassification === "high_savings"
      ? `Your stack shows ${formatUsd(totals.monthlySavings)}/mo in savings (> $1,000/mo). Enter your email to save this audit, receive the link, and optionally schedule a Meterline routing walkthrough.`
      : tierClassification === "already_efficient"
        ? "Your setup is already lean—we won't pitch unnecessary migrations. Save your baseline or get notified when providers lower token prices."
        : "Enter your email to save this audit, receive it in your inbox, and create a sanitized public link (email & company stripped).";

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
    <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="border-b border-[#E2E8F0] pb-3.5">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#065F46]">
          <Mail className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Save &amp; Share Audit</span>
        </p>
        <h3 className="mt-1 text-sm font-semibold text-[#0F172A]">
          {headingText}
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-[#475569]">
          {subText}
        </p>
      </div>

      {savedResult ? (
        <div className="mt-4 space-y-4">
          <div className="rounded-md border border-[#065F46]/40 bg-[#ECFDF5] p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#065F46]">
              Report Saved · <span className="font-mono">#{savedResult.id}</span>
            </p>
            <p className="mt-1 text-xs text-[#0F172A]">
              {savedResult.emailStatus}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <code className="flex-1 overflow-x-auto rounded border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs text-[#0F172A]">
                {savedResult.publicUrl}
              </code>
              <button
                type="button"
                onClick={handleCopyShareUrl}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#0F172A] px-3 py-2 text-xs font-medium text-white hover:bg-[#1E293B]"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copied ? "Copied" : "Copy Link"}</span>
              </button>
              <Link
                href={savedResult.publicPath}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#065F46] bg-white px-3 py-2 text-xs font-medium text-[#065F46] hover:bg-[#F8FAFC]"
              >
                <span>Open Public View</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
            <p className="mt-2 text-xs text-[#475569]">
              Email, company name, and role are automatically stripped from{" "}
              <code className="font-mono text-[11px]">{savedResult.publicPath}</code>.
            </p>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[#475569]">
              Dynamic Social Link Preview (Open Graph / X Card):
            </p>
            <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-2">
              <Image
                src={`/api/og?id=${encodeURIComponent(savedResult.id)}`}
                alt="MeterCheck shareable savings Open Graph card"
                width={1200}
                height={630}
                unoptimized
                className="h-auto w-full rounded border border-[#E2E8F0]"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSavedResult(null)}
            className="cursor-pointer text-xs font-medium text-[#475569] underline underline-offset-4 hover:text-[#0F172A]"
          >
            Save another copy or update email
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="lead-email"
                className="block text-xs font-medium text-[#0F172A]"
              >
                Work Email <span className="text-[#BE123C]">*</span>
              </label>
              <input
                id="lead-email"
                type="email"
                required
                maxLength={160}
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="lead-company"
                className="block text-xs font-medium text-[#0F172A]"
              >
                Company{" "}
                <span className="font-normal text-[#475569]">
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
                className="mt-1 w-full rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="lead-role"
                className="block text-xs font-medium text-[#0F172A]"
              >
                Role{" "}
                <span className="font-normal text-[#475569]">(Optional)</span>
              </label>
              <input
                id="lead-role"
                type="text"
                maxLength={80}
                placeholder="Founder, CTO, Staff Engineer..."
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="lead-spend-band"
                className="block text-xs font-medium text-[#0F172A]"
              >
                Monthly LLM Spend{" "}
                <span className="font-normal text-[#475569]">(Optional)</span>
              </label>
              <select
                id="lead-spend-band"
                value={spendBand}
                onChange={(e) => setSpendBand(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
              >
                {SPEND_BANDS.map((band) => (
                  <option key={band} value={band}>
                    {band}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2 border-t border-[#E2E8F0] pt-3 text-xs text-[#0F172A]">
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
                  call (&gt; $1,000/mo savings)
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
                Email me if providers drop prices for my selected models
              </span>
            </label>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-md border border-[#BE123C]/30 bg-[#FFF1F2] px-3.5 py-2.5 text-xs text-[#9F1239]"
            >
              {errorMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs text-[#475569]">
              Email &amp; company are stripped on <code className="font-mono text-[11px]">/r/[id]</code>.
            </span>
            <button
              type="submit"
              disabled={saving}
              className="cursor-pointer rounded-md bg-[#065F46] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#047857] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Saving & Creating Link..." : "Save Report & Get Link"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
