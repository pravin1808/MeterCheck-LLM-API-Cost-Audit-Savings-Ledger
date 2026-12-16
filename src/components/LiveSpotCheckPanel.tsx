"use client";

import { ArrowRight, Clock, Columns2 } from "lucide-react";
import { useState } from "react";
import type { SpotCheckModelOutput } from "@/lib/spot-check/runner";

const SAMPLE_SPOT_PROMPTS = [
  "Classify this support ticket into billing, bug, or feature_request and reply in 1 sentence: 'I upgraded yesterday and got billed twice on my Visa.'",
  "Summarize the main user complaint in 2 bullets: 'App loads quickly on desktop, but checkout fails on Safari mobile whenever a discount code is applied.'",
];

function formatTinyUsd(usd: number): string {
  if (usd <= 0) return "$0.0000";
  if (usd < 0.0001) return "<$0.0001";
  return `$${usd.toFixed(4)}`;
}

function OutputCard({ data }: { data: SpotCheckModelOutput }) {
  return (
    <div className="flex flex-col justify-between rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-[#E2E8F0] pb-2">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wide text-[#475569]">
              {data.roleLabel}
            </p>
            <p className="text-xs font-semibold text-[#0F172A]">
              {data.modelName}
            </p>
          </div>
          <span className="rounded border border-[#E2E8F0] bg-white px-2 py-0.5 text-[11px] font-medium tabular-nums text-[#475569]">
            {data.rateLabel}
          </span>
        </div>

        <p
          className={`mt-2.5 whitespace-pre-wrap text-xs leading-relaxed ${
            data.ok ? "text-[#0F172A]" : "text-[#BE123C]"
          }`}
        >
          {data.answer}
        </p>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-[#E2E8F0] pt-2 text-xs tabular-nums text-[#475569]">
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3 w-3" aria-hidden="true" />
          {data.latencyMs}ms
        </span>
        <span>Est. call: {formatTinyUsd(data.estimatedCostUsd)}</span>
      </div>
    </div>
  );
}

export function LiveSpotCheckPanel() {
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<{
    left: SpotCheckModelOutput;
    right: SpotCheckModelOutput;
  } | null>(null);

  async function handleRunSpotCheck(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);

    if (prompt.trim().length < 10) {
      setErrorMsg("Enter at least 10 characters to run a live spot-check.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/spot-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });

      const payload = (await res.json()) as {
        ok: boolean;
        message?: string;
        left?: SpotCheckModelOutput;
        right?: SpotCheckModelOutput;
      };

      if (!payload.ok || !payload.left || !payload.right) {
        setErrorMsg(
          payload.message ?? "Could not run live spot-check right now.",
        );
        return;
      }

      setResult({ left: payload.left, right: payload.right });
    } catch {
      setErrorMsg("Network error running live spot-check.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E2E8F0] pb-3.5">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#0F172A]">
            <Columns2 className="h-3.5 w-3.5 text-[#065F46]" aria-hidden="true" />
            <span>Live Quality Spot-Check (Bonus)</span>
          </p>
          <h3 className="mt-1 text-sm font-semibold text-[#0F172A]">
            Test one real prompt side-by-side before switching tiers
          </h3>
          <p className="mt-0.5 text-xs text-[#475569]">
            Compares live mid-tier (<code className="font-mono">Gemini 4 Hydrogen</code>) vs
            lower-cost (<code className="font-mono">Gemini 3.5 Flash-Lite</code>) responses.
            Capped at 400 chars &amp; 3 runs/hour per IP.
          </p>
        </div>
      </div>

      <form onSubmit={handleRunSpotCheck} className="mt-4 space-y-3">
        <div>
          <div className="flex items-baseline justify-between gap-2">
            <label
              htmlFor="spot-check-prompt"
              className="text-xs font-medium text-[#0F172A]"
            >
              Test Prompt
            </label>
            <span className="font-mono text-[11px] tabular-nums text-[#475569]">
              {prompt.length}/400
            </span>
          </div>
          <textarea
            id="spot-check-prompt"
            rows={2}
            maxLength={400}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Paste one real prompt (no secrets or PII) to compare mid-tier vs lower-cost output quality..."
            className="mt-1 w-full rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A] placeholder:text-[#475569] focus:border-[#0F172A] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_SPOT_PROMPTS.map((sample, idx) => (
              <button
                key={sample}
                type="button"
                onClick={() => setPrompt(sample)}
                className="cursor-pointer rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#475569] hover:border-[#0F172A] hover:text-[#0F172A]"
              >
                Sample #{idx + 1}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1E293B] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span>{loading ? "Running Both Models..." : "Run Spot-Check"}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </form>

      {errorMsg && (
        <div
          role="alert"
          className="mt-3 rounded-md border border-[#BE123C]/30 bg-[#FFF1F2] px-3.5 py-2.5 text-xs text-[#9F1239]"
        >
          {errorMsg}
        </div>
      )}

      {result && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <OutputCard data={result.left} />
          <OutputCard data={result.right} />
        </div>
      )}
    </div>
  );
}
