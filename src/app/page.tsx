import { Calculator, Lock, ShieldCheck } from "lucide-react";
import { EmbedSnippetBox } from "@/components/EmbedSnippetBox";
import { FaqSection } from "@/components/FaqSection";
import { MeterCheckWorkspace } from "@/components/MeterCheckWorkspace";
import { PricingCatalogSection } from "@/components/PricingCatalogSection";

export default function HomePage() {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <svg
              width="20"
              height="20"
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden="true"
            >
              <rect width="20" height="20" rx="4" fill="#0F172A" />
              <rect x="4" y="11" width="3" height="5" fill="#10B981" />
              <rect x="8.5" y="7" width="3" height="9" fill="#10B981" />
              <rect x="13" y="4" width="3" height="12" fill="#FFFFFF" />
            </svg>
            <span className="text-[15px] font-semibold tracking-tight text-[#0F172A]">
              MeterCheck
            </span>
            <span className="hidden text-xs font-medium text-[#475569] sm:inline">
              by Meterline
            </span>
          </div>

          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-5 text-xs font-medium text-[#475569]"
          >
            <a href="#studio" className="hover:text-[#0F172A]">
              Audit Studio
            </a>
            <a href="#pricing-ledger" className="hover:text-[#0F172A]">
              Pricing
            </a>
            <a href="#faq" className="hover:text-[#0F172A]">
              FAQ
            </a>
            <span className="hidden rounded-full border border-[#065F46]/25 bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-medium text-[#065F46] md:inline">
              6 Providers · Dec 2026
            </span>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-6 sm:py-8">
        {/* Tight Editorial Hero Strip */}
        <section className="flex flex-col justify-between gap-4 rounded-lg border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:flex-row sm:items-center sm:p-6">
          <div className="max-w-2xl">
            <h1 className="text-xl font-semibold tracking-tight text-[#0F172A] sm:text-[26px] sm:leading-tight">
              Cut your LLM API bill without hurting quality.
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#475569]">
              Audit your AI spend across six providers in 60 seconds—model
              tiers, caching, batching, and routing with zero double-counting.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 text-xs font-medium text-[#334155] sm:shrink-0 sm:flex-col sm:items-end">
            <span className="inline-flex items-center gap-1.5 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1">
              <ShieldCheck
                className="h-3.5 w-3.5 text-[#065F46]"
                aria-hidden="true"
              />
              No login required
            </span>
            <span className="inline-flex items-center gap-1.5 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1">
              <Calculator
                className="h-3.5 w-3.5 text-[#065F46]"
                aria-hidden="true"
              />
              Pure math, zero AI guessing
            </span>
            <span className="inline-flex items-center gap-1.5 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1">
              <Lock
                className="h-3.5 w-3.5 text-[#065F46]"
                aria-hidden="true"
              />
              Private fields stripped on share
            </span>
          </div>
        </section>

        {/* Main 2-Column Audit Studio */}
        <div id="studio">
          <MeterCheckWorkspace />
        </div>

        {/* Compact Provider-Tabbed Pricing Reference */}
        <PricingCatalogSection />

        {/* 5-Question FAQ */}
        <FaqSection />

        {/* Blog / Documentation Embed Widget */}
        <EmbedSnippetBox />
      </main>

      <footer className="border-t border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-[#475569] sm:px-6">
          <span>
            MeterCheck · Built for Meterline (fictional assignment company)
          </span>
          <span>
            Drafts stay in your browser unless you save a report.
          </span>
        </div>
      </footer>
    </div>
  );
}
