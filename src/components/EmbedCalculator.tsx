"use client";

import { ArrowUpRight } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  MODEL_BY_ID,
  MODEL_CATALOG,
  PROVIDER_LABELS,
  TASK_TYPE_LABELS,
  calculateCostReport,
  type ProviderId,
  type QualityRequirement,
  type TaskType,
} from "@/lib/cost-engine";

interface EmbedCalculatorProps {
  initialModelId?: string;
  initialRequests?: number;
  initialTaskType?: TaskType;
  referrerHost?: string;
}

const PROVIDERS: ProviderId[] = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "fireworks",
];

const REQUEST_PRESETS = [
  { label: "10k", value: 10_000 },
  { label: "50k", value: 50_000 },
  { label: "200k", value: 200_000 },
  { label: "1M", value: 1_000_000 },
];

function formatUsd(amount: number): string {
  return `$${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function EmbedCalculator({
  initialModelId,
  initialRequests,
  initialTaskType,
  referrerHost,
}: EmbedCalculatorProps) {
  const safeInitialModel =
    initialModelId && MODEL_BY_ID[initialModelId]
      ? initialModelId
      : "gpt-6.3-astra";
  const safeInitialRequests =
    initialRequests && Number.isFinite(initialRequests) && initialRequests > 0
      ? Math.min(100_000_000, Math.round(initialRequests))
      : 40_000;
  const safeInitialTask: TaskType =
    initialTaskType && TASK_TYPE_LABELS[initialTaskType]
      ? initialTaskType
      : "chat";

  const [currentModelId, setCurrentModelId] = useState(safeInitialModel);
  const [requestsPerMonth, setRequestsPerMonth] = useState(safeInitialRequests);
  const [avgInputTokens, setAvgInputTokens] = useState(2_000);
  const [avgOutputTokens, setAvgOutputTokens] = useState(350);
  const [taskType, setTaskType] = useState<TaskType>(safeInitialTask);
  const [qualityRequirement, setQualityRequirement] =
    useState<QualityRequirement>("good_enough");
  const [repeatedPrefixShare, setRepeatedPrefixShare] = useState(0.6);
  const [batchEligibleShare, setBatchEligibleShare] = useState(0);

  const rootRef = useRef<HTMLDivElement | null>(null);

  const report = useMemo(() => {
    return calculateCostReport([
      {
        id: "embed-line-1",
        label: "Embedded Workload",
        currentModelId,
        requestsPerMonth: Math.max(1, requestsPerMonth || 1),
        avgInputTokens: Math.max(1, avgInputTokens || 1),
        avgOutputTokens: Math.max(1, avgOutputTokens || 1),
        taskType,
        qualityRequirement,
        repeatedPrefixShare,
        batchEligibleShare,
      },
    ]);
  }, [
    currentModelId,
    requestsPerMonth,
    avgInputTokens,
    avgOutputTokens,
    taskType,
    qualityRequirement,
    repeatedPrefixShare,
    batchEligibleShare,
  ]);

  useEffect(() => {
    const node = rootRef.current;
    if (!node || typeof window === "undefined" || window.parent === window) {
      return;
    }

    const postHeight = () => {
      window.parent.postMessage(
        {
          type: "metercheck:resize",
          height: node.scrollHeight + 4,
        },
        "*",
      );
    };

    postHeight();
    if (typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver(() => postHeight());
    observer.observe(node);
    return () => observer.disconnect();
  }, [report]);

  const primaryLine = report.lines[0];
  const { totals } = report;
  const fullAppHref = referrerHost
    ? `/?src=embed&ref=${encodeURIComponent(referrerHost)}`
    : "/?src=embed";

  return (
    <div
      ref={rootRef}
      className="mx-auto max-w-2xl overflow-hidden rounded-lg border border-[#CBD5E1] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.05)]"
    >
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#0F172A] px-4 py-2.5 text-white">
        <div className="flex items-center gap-2">
          <svg
            width="16"
            height="16"
            viewBox="0 0 20 20"
            fill="none"
            aria-hidden="true"
          >
            <rect width="20" height="20" rx="4" fill="#1E293B" />
            <rect x="4" y="11" width="3" height="5" fill="#10B981" />
            <rect x="8.5" y="7" width="3" height="9" fill="#10B981" />
            <rect x="13" y="4" width="3" height="12" fill="#FFFFFF" />
          </svg>
          <span className="font-mono text-xs font-semibold tracking-tight">
            MeterCheck
          </span>
          <span className="text-[11px] text-slate-300">
            · LLM Cost Quick-Audit
          </span>
        </div>

        <a
          href={fullAppHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-emerald-300 hover:text-white"
        >
          <span>Full Multi-Line Audit</span>
          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
        </a>
      </div>

      {/* Inputs */}
      <div className="grid gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label
            htmlFor="embed-model"
            className="block font-mono text-[11px] font-medium uppercase tracking-wider text-[#475569]"
          >
            Current Model
          </label>
          <select
            id="embed-model"
            value={currentModelId}
            onChange={(e) => setCurrentModelId(e.target.value)}
            className="mt-1 w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
          >
            {PROVIDERS.map((provider) => (
              <optgroup key={provider} label={PROVIDER_LABELS[provider]}>
                {MODEL_CATALOG.filter((m) => m.provider === provider).map(
                  (model) => (
                    <option key={model.id} value={model.id}>
                      {model.name} (${model.inputPer1M}/${model.outputPer1M}{" "}
                      per 1M)
                    </option>
                  ),
                )}
              </optgroup>
            ))}
          </select>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="embed-requests"
              className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#475569]"
            >
              Requests / Month
            </label>
            <div className="flex gap-1">
              {REQUEST_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setRequestsPerMonth(preset.value)}
                  className={`cursor-pointer rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                    requestsPerMonth === preset.value
                      ? "border-[#0F172A] bg-[#0F172A] text-white"
                      : "border-[#CBD5E1] bg-white text-[#475569] hover:border-[#0F172A]"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
          <input
            id="embed-requests"
            type="number"
            min={1}
            max={1_000_000_000}
            value={requestsPerMonth}
            onChange={(e) => setRequestsPerMonth(Number(e.target.value) || 0)}
            className="mt-1 w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label
              htmlFor="embed-in-tokens"
              className="block font-mono text-[11px] font-medium uppercase tracking-wider text-[#475569]"
            >
              Avg Input Tok
            </label>
            <input
              id="embed-in-tokens"
              type="number"
              min={1}
              max={1_000_000}
              value={avgInputTokens}
              onChange={(e) => setAvgInputTokens(Number(e.target.value) || 0)}
              className="mt-1 w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="embed-out-tokens"
              className="block font-mono text-[11px] font-medium uppercase tracking-wider text-[#475569]"
            >
              Avg Output Tok
            </label>
            <input
              id="embed-out-tokens"
              type="number"
              min={1}
              max={500_000}
              value={avgOutputTokens}
              onChange={(e) => setAvgOutputTokens(Number(e.target.value) || 0)}
              className="mt-1 w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="embed-task"
            className="block font-mono text-[11px] font-medium uppercase tracking-wider text-[#475569]"
          >
            Task Type
          </label>
          <select
            id="embed-task"
            value={taskType}
            onChange={(e) => setTaskType(e.target.value as TaskType)}
            className="mt-1 w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
          >
            {(Object.keys(TASK_TYPE_LABELS) as TaskType[]).map((key) => (
              <option key={key} value={key}>
                {TASK_TYPE_LABELS[key]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="embed-quality"
            className="block font-mono text-[11px] font-medium uppercase tracking-wider text-[#475569]"
          >
            Quality Requirement
          </label>
          <select
            id="embed-quality"
            value={qualityRequirement}
            onChange={(e) =>
              setQualityRequirement(e.target.value as QualityRequirement)
            }
            className="mt-1 w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#0F172A] focus:border-[#0F172A] focus:outline-none"
          >
            <option value="must_stay_frontier">Must stay frontier</option>
            <option value="good_enough">Good enough is fine</option>
            <option value="cheapest_that_works">Cheapest that works</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="embed-prefix"
            className="block font-mono text-[11px] font-medium uppercase tracking-wider text-[#475569]"
          >
            Repeated Prefix: {Math.round(repeatedPrefixShare * 100)}%
          </label>
          <input
            id="embed-prefix"
            type="range"
            min={0}
            max={95}
            step={5}
            value={Math.round(repeatedPrefixShare * 100)}
            onChange={(e) =>
              setRepeatedPrefixShare(Number(e.target.value) / 100)
            }
            className="mt-2 w-full accent-[#065F46]"
          />
        </div>

        <div>
          <label
            htmlFor="embed-batch"
            className="block font-mono text-[11px] font-medium uppercase tracking-wider text-[#475569]"
          >
            Can Wait 24h (Batch): {Math.round(batchEligibleShare * 100)}%
          </label>
          <input
            id="embed-batch"
            type="range"
            min={0}
            max={100}
            step={10}
            value={Math.round(batchEligibleShare * 100)}
            onChange={(e) =>
              setBatchEligibleShare(Number(e.target.value) / 100)
            }
            className="mt-2 w-full accent-[#065F46]"
          />
        </div>
      </div>

      {/* Live Output Ledger */}
      <div className="space-y-3 p-4">
        <div className="grid grid-cols-3 divide-x divide-[#E2E8F0] rounded-md border border-[#CBD5E1] bg-white">
          <div className="p-2.5 sm:p-3">
            <p className="font-mono text-[10px] uppercase text-[#475569]">
              Current / Mo
            </p>
            <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#BE123C] sm:text-lg">
              {formatUsd(totals.currentMonthlySpend)}
            </p>
          </div>
          <div className="p-2.5 sm:p-3">
            <p className="font-mono text-[10px] uppercase text-[#475569]">
              Optimized / Mo
            </p>
            <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#0F172A] sm:text-lg">
              {formatUsd(totals.optimizedMonthlySpend)}
            </p>
          </div>
          <div className="bg-[#ECFDF5] p-2.5 sm:p-3">
            <p className="font-mono text-[10px] uppercase text-[#065F46]">
              Annual Savings
            </p>
            <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-[#065F46] sm:text-lg">
              {formatUsd(totals.annualSavings)}
            </p>
          </div>
        </div>

        {primaryLine && (
          <div className="space-y-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-medium text-[#0F172A]">
                {primaryLine.currentModel.name} →{" "}
                <strong className="text-[#065F46]">
                  {primaryLine.recommendedModel.name}
                </strong>
              </span>
              <span className="font-mono text-[11px] font-semibold tabular-nums text-[#065F46]">
                Save {formatUsd(totals.monthlySavings)}/mo
              </span>
            </div>
            <p className="text-[11px] leading-relaxed text-[#475569]">
              {primaryLine.reason}
            </p>
            <div className="flex flex-wrap gap-x-3 gap-y-1 border-t border-[#E2E8F0] pt-2 font-mono text-[10px] text-[#475569]">
              <span>Downgrade: −{formatUsd(totals.levers.downgrade)}</span>
              <span>Cache: −{formatUsd(totals.levers.caching)}</span>
              <span>Batch: −{formatUsd(totals.levers.batch)}</span>
              <span>Routing: −{formatUsd(totals.levers.routing)}</span>
              <span className="font-semibold text-[#065F46]">
                Meterline 20%: −{formatUsd(totals.levers.meterline)}
              </span>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <span className="font-mono text-[10px] text-[#475569]">
            Deterministic math · Zero AI guessing · Dec 2026 prices
          </span>
          <a
            href={fullAppHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-md bg-[#065F46] px-3.5 py-1.5 font-mono text-xs font-medium text-white transition-colors hover:bg-[#047857]"
          >
            <span>Add More Lines or Upload CSV</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
