"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";
import {
  MODEL_CATALOG,
  PROVIDER_LABELS,
  type ProviderId,
} from "@/lib/cost-engine";

const PROVIDER_TABS: Array<{ id: "all" | ProviderId; label: string }> = [
  { id: "all", label: `All (${MODEL_CATALOG.length})` },
  { id: "openai", label: "OpenAI" },
  { id: "anthropic", label: "Anthropic" },
  { id: "google", label: "Google" },
  { id: "mistral", label: "Mistral" },
  { id: "deepseek", label: "DeepSeek" },
  { id: "fireworks", label: "Fireworks" },
];

export function PricingCatalogSection() {
  const [activeProvider, setActiveProvider] = useState<"all" | ProviderId>(
    "openai",
  );

  const visibleModels =
    activeProvider === "all"
      ? MODEL_CATALOG
      : MODEL_CATALOG.filter((m) => m.provider === activeProvider);

  return (
    <section
      id="pricing-ledger"
      aria-labelledby="catalog-heading"
      className="rounded-lg border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4">
        <div>
          <h2
            id="catalog-heading"
            className="text-sm font-semibold text-[#0F172A]"
          >
            Verified Provider Pricing Reference
          </h2>
          <p className="mt-0.5 text-xs text-[#475569]">
            Official rates checked 2026-12-12 · USD per 1M tokens ·{" "}
            {PROVIDER_LABELS.fireworks} covers open-weight serverless
          </p>
        </div>

        <div
          className="flex flex-wrap gap-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-1"
          role="tablist"
          aria-label="Filter models by provider"
        >
          {PROVIDER_TABS.map((tab) => {
            const selected = activeProvider === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveProvider(tab.id)}
                className={`cursor-pointer rounded px-2.5 py-1 font-mono text-xs transition-colors ${
                  selected
                    ? "bg-white font-semibold text-[#0F172A] shadow-xs"
                    : "text-[#475569] hover:text-[#0F172A]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] font-mono text-[#475569]">
              <th className="px-5 py-2.5 font-medium">Provider</th>
              <th className="px-3 py-2.5 font-medium">Model</th>
              <th className="px-3 py-2.5 font-medium">Tier</th>
              <th className="px-3 py-2.5 text-right font-medium">Input / 1M</th>
              <th className="px-3 py-2.5 text-right font-medium">
                Output / 1M
              </th>
              <th className="px-3 py-2.5 text-right font-medium">Cache Read</th>
              <th className="px-3 py-2.5 text-right font-medium">Batch Off</th>
              <th className="px-5 py-2.5 text-right font-medium">Source</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {visibleModels.map((model) => (
              <tr key={model.id} className="hover:bg-[#F8FAFC]">
                <td className="px-5 py-2.5 text-[#475569]">
                  {model.providerLabel}
                </td>
                <td className="px-3 py-2.5 font-medium text-[#0F172A]">
                  {model.name}
                </td>
                <td className="px-3 py-2.5 font-mono uppercase text-[#475569]">
                  {model.sizeTier}
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#0F172A]">
                  ${model.inputPer1M.toFixed(2)}
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#0F172A]">
                  ${model.outputPer1M.toFixed(2)}
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#475569]">
                  {model.cachedReadPer1M !== null
                    ? `$${model.cachedReadPer1M.toFixed(3).replace(/0$/, "")}`
                    : "—"}
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#475569]">
                  {model.batchDiscount > 0
                    ? `${Math.round(model.batchDiscount * 100)}%`
                    : "—"}
                </td>
                <td className="px-5 py-2.5 text-right font-mono">
                  <a
                    href={model.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#065F46] underline underline-offset-2 hover:text-[#0F172A]"
                  >
                    Docs
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
