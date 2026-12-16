"use client";

import { Check, Copy, Printer } from "lucide-react";
import { useState } from "react";

interface PublicReportActionsProps {
  reportId: string;
}

export function PublicReportActions({ reportId }: PublicReportActionsProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopyLink() {
    const shareUrl = `${window.location.origin}/r/${encodeURIComponent(reportId)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be blocked in restricted contexts
    }
  }

  function handlePrint() {
    window.print();
  }

  return (
    <div className="print:hidden flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={handleCopyLink}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 font-mono text-xs font-medium text-[#0F172A] transition-colors hover:border-[#0F172A] hover:bg-[#F8FAFC]"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-[#065F46]" aria-hidden="true" />
        ) : (
          <Copy className="h-3.5 w-3.5 text-[#475569]" aria-hidden="true" />
        )}
        <span>{copied ? "Copied Link" : "Copy Share Link"}</span>
      </button>

      <button
        type="button"
        onClick={handlePrint}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 font-mono text-xs font-medium text-[#0F172A] transition-colors hover:border-[#0F172A] hover:bg-[#F8FAFC]"
      >
        <Printer className="h-3.5 w-3.5 text-[#475569]" aria-hidden="true" />
        <span>Print / Save PDF</span>
      </button>
    </div>
  );
}
