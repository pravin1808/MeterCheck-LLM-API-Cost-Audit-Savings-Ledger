"use client";

import { Check, Code2, Copy, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";

const FALLBACK_ORIGIN =
  process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, "") ||
  "https://metercheck-eta.vercel.app";

const emptySubscribe = () => () => {};

function useAppOrigin(): string {
  return useSyncExternalStore(
    emptySubscribe,
    () => window.location.origin,
    () => FALLBACK_ORIGIN,
  );
}

export function EmbedSnippetBox() {
  const origin = useAppOrigin();
  const [copied, setCopied] = useState(false);

  const scriptSnippet = `<div id="metercheck-widget"></div>\n<script src="${origin}/widget.js" async></script>`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(scriptSnippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be unavailable
    }
  }

  return (
    <section
      aria-labelledby="embed-heading"
      className="print:hidden rounded-lg border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#065F46]">
            <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Embeddable Calculator Widget</span>
          </p>
          <h2
            id="embed-heading"
            className="mt-1 text-sm font-semibold text-[#0F172A]"
          >
            Add MeterCheck to a technical blog post or FinOps guide
          </h2>
          <p className="mt-1 text-xs text-[#475569]">
            Drop one script tag into HTML, Ghost, Webflow, or Markdown embeds. Zero external dependencies and automatic height resizing.
          </p>
        </div>

        <Link
          href="/embed"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 font-mono text-xs font-medium text-[#0F172A] transition-colors hover:border-[#0F172A] hover:bg-white"
        >
          <span>Preview /embed</span>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-stretch">
        <pre className="flex-1 overflow-x-auto rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 font-mono text-xs leading-relaxed text-[#0F172A]">
          <code>{scriptSnippet}</code>
        </pre>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-[#0F172A] px-3.5 py-2 font-mono text-xs font-medium text-white transition-colors hover:bg-[#1E293B]"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
          ) : (
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{copied ? "Copied Script" : "Copy Snippet"}</span>
        </button>
      </div>
    </section>
  );
}
