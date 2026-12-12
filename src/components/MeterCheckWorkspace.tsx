"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  MODEL_BY_ID,
  MODEL_CATALOG,
  PROVIDER_LABELS,
  TASK_TYPE_LABELS,
  calculateCostReport,
  type CostReport,
  type ProviderId,
  type QualityRequirement,
  type TaskType,
  type WorkloadLineInput,
} from "@/lib/cost-engine";
import type { InferredFieldName } from "@/lib/intake/schema";
import { ResultsLedger } from "./ResultsLedger";

const STORAGE_KEY = "metercheck:workload-state:v1";

const PROVIDERS: ProviderId[] = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "fireworks",
];

const QUALITY_OPTIONS: Array<{
  value: QualityRequirement;
  label: string;
}> = [
  { value: "must_stay_frontier", label: "Must stay frontier" },
  { value: "good_enough", label: "Good enough is fine" },
  { value: "cheapest_that_works", label: "Cheapest that works" },
];

interface EditableWorkloadLine extends WorkloadLineInput {
  inferredFields: InferredFieldName[];
}

interface PersistedState {
  plainText: string;
  lines: EditableWorkloadLine[];
  hasCalculated: boolean;
}

const DEFAULT_LINES: EditableWorkloadLine[] = [
  {
    id: "line-1",
    label: "Support Chat Assistant",
    currentModelId: "gpt-6.3-astra",
    requestsPerMonth: 40_000,
    avgInputTokens: 2_200,
    avgOutputTokens: 350,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0.7,
    batchEligibleShare: 0,
    inferredFields: [],
  },
  {
    id: "line-2",
    label: "Nightly Ticket Tagging",
    currentModelId: "gpt-6.2-sol",
    requestsPerMonth: 200_000,
    avgInputTokens: 1_200,
    avgOutputTokens: 80,
    taskType: "classification_extraction",
    qualityRequirement: "cheapest_that_works",
    repeatedPrefixShare: 0.6,
    batchEligibleShare: 1,
    inferredFields: [],
  },
];

const SAMPLE_PLAIN_ENGLISH =
  "We run a customer support bot on GPT-4-class models doing about 40k chats a month with a long system prompt, plus a nightly job that tags 200k support tickets.";

function createBlankLine(index: number): EditableWorkloadLine {
  return {
    id: `line-${Date.now()}-${index}`,
    label: `Workload Line ${index}`,
    currentModelId: "gpt-6.2-sol",
    requestsPerMonth: 25_000,
    avgInputTokens: 1_500,
    avgOutputTokens: 300,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0.5,
    batchEligibleShare: 0,
    inferredFields: [],
  };
}

function InferredBadge() {
  return (
    <span className="ml-1.5 border border-[#F59E0B]/50 bg-[#FFFBEB] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wide text-[#B45309]">
      Inferred
    </span>
  );
}

const DEFAULT_PERSISTED_STATE: PersistedState = {
  plainText: "",
  lines: DEFAULT_LINES,
  hasCalculated: false,
};

let cachedStorageRaw: string | null = null;
let cachedStorageValue: PersistedState = DEFAULT_PERSISTED_STATE;

function subscribeWorkloadStorage(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener("metercheck:storage", handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener("metercheck:storage", handler);
  };
}

function getWorkloadSnapshot(): PersistedState {
  if (typeof window === "undefined") return DEFAULT_PERSISTED_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PERSISTED_STATE;
    if (raw === cachedStorageRaw) return cachedStorageValue;

    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const validLines =
      Array.isArray(parsed.lines) && parsed.lines.length > 0
        ? parsed.lines.filter(
            (l) =>
              l &&
              typeof l.currentModelId === "string" &&
              Boolean(MODEL_BY_ID[l.currentModelId]),
          )
        : [];

    cachedStorageRaw = raw;
    cachedStorageValue = {
      plainText: typeof parsed.plainText === "string" ? parsed.plainText : "",
      lines: validLines.length > 0 ? validLines : DEFAULT_LINES,
      hasCalculated: Boolean(parsed.hasCalculated),
    };
    return cachedStorageValue;
  } catch {
    return DEFAULT_PERSISTED_STATE;
  }
}

function getServerWorkloadSnapshot(): PersistedState {
  return DEFAULT_PERSISTED_STATE;
}

function writeWorkloadStorage(next: PersistedState): void {
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(next);
    cachedStorageRaw = serialized;
    cachedStorageValue = next;
    window.localStorage.setItem(STORAGE_KEY, serialized);
    window.dispatchEvent(new Event("metercheck:storage"));
  } catch {
    // Ignore quota/private-mode storage failures.
  }
}

export function MeterCheckWorkspace() {
  const persisted = useSyncExternalStore(
    subscribeWorkloadStorage,
    getWorkloadSnapshot,
    getServerWorkloadSnapshot,
  );
  const { plainText, lines, hasCalculated } = persisted;

  const [needsReviewBeforeCalc, setNeedsReviewBeforeCalc] = useState(false);
  const [assumptionsNote, setAssumptionsNote] = useState<string | null>(null);
  const [intakeLoading, setIntakeLoading] = useState(false);
  const [intakeNotice, setIntakeNotice] = useState<{
    type: "error" | "info";
    message: string;
  } | null>(null);

  const manualFormRef = useRef<HTMLDivElement>(null);
  const saveSectionRef = useRef<HTMLDivElement>(null);

  const report: CostReport | null = useMemo(() => {
    if (!hasCalculated || lines.length === 0) return null;
    try {
      return calculateCostReport(lines);
    } catch {
      return null;
    }
  }, [hasCalculated, lines]);

  function updateLineField<K extends keyof EditableWorkloadLine>(
    lineId: string,
    field: K,
    value: EditableWorkloadLine[K],
    inferredKey?: InferredFieldName,
  ) {
    const nextLines = lines.map((line) => {
      if (line.id !== lineId) return line;
      const nextInferred = inferredKey
        ? line.inferredFields.filter((item) => item !== inferredKey)
        : line.inferredFields;
      return {
        ...line,
        [field]: value,
        inferredFields: nextInferred,
      };
    });
    writeWorkloadStorage({ ...persisted, lines: nextLines });
  }

  function handleProviderChange(lineId: string, provider: ProviderId) {
    const providerModels = MODEL_CATALOG.filter((m) => m.provider === provider);
    const defaultModel =
      providerModels.find((m) => m.sizeTier === "mid") ?? providerModels[0];
    if (!defaultModel) return;
    updateLineField(lineId, "currentModelId", defaultModel.id, "currentModelId");
  }

  function handleAddLine() {
    writeWorkloadStorage({
      ...persisted,
      lines: [...lines, createBlankLine(lines.length + 1)],
    });
  }

  function handleRemoveLine(lineId: string) {
    if (lines.length <= 1) return;
    writeWorkloadStorage({
      ...persisted,
      lines: lines.filter((l) => l.id !== lineId),
    });
  }

  function handleLoadSample() {
    writeWorkloadStorage({
      plainText: SAMPLE_PLAIN_ENGLISH,
      lines: DEFAULT_LINES,
      hasCalculated: true,
    });
    setIntakeNotice(null);
    setAssumptionsNote(null);
    setNeedsReviewBeforeCalc(false);
  }

  function handleReset() {
    setNeedsReviewBeforeCalc(false);
    setAssumptionsNote(null);
    setIntakeNotice(null);
    writeWorkloadStorage(DEFAULT_PERSISTED_STATE);
  }

  async function handleExtractFromPlainEnglish(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setIntakeNotice(null);
    setAssumptionsNote(null);

    if (plainText.trim().length < 10) {
      setIntakeNotice({
        type: "error",
        message: "Please write at least 10 characters describing your AI workload.",
      });
      return;
    }

    setIntakeLoading(true);
    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: plainText }),
      });

      const payload = (await response.json()) as {
        ok: boolean;
        message?: string;
        fallbackToManual?: boolean;
        data?: {
          lines: Array<Omit<EditableWorkloadLine, "id">>;
          assumptionsNote?: string;
        };
      };

      if (!payload.ok || !payload.data) {
        setIntakeNotice({
          type: "error",
          message:
            payload.message ??
            "AI extraction failed. Please fill out the manual workload form below.",
        });
        manualFormRef.current?.scrollIntoView({ behavior: "smooth" });
        return;
      }

      const extracted: EditableWorkloadLine[] = payload.data.lines.map(
        (item, idx) => ({
          ...item,
          id: `ai-line-${Date.now()}-${idx}`,
          inferredFields: item.inferredFields ?? [],
        }),
      );

      // Wait for explicit user review before running cost calculation.
      writeWorkloadStorage({
        plainText,
        lines: extracted,
        hasCalculated: false,
      });
      setNeedsReviewBeforeCalc(true);
      setAssumptionsNote(payload.data.assumptionsNote ?? null);
      setIntakeNotice({
        type: "info",
        message: `Extracted ${extracted.length} workload ${
          extracted.length === 1 ? "line" : "lines"
        }. Review any fields tagged Inferred below, then click Calculate Cost Audit.`,
      });
      manualFormRef.current?.scrollIntoView({ behavior: "smooth" });
    } catch {
      setIntakeNotice({
        type: "error",
        message:
          "Network error calling AI intake. Switched to manual workload entry below.",
      });
      manualFormRef.current?.scrollIntoView({ behavior: "smooth" });
    } finally {
      setIntakeLoading(false);
    }
  }

  function handleCalculateAudit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNeedsReviewBeforeCalc(false);
    writeWorkloadStorage({ ...persisted, hasCalculated: true });
  }

  return (
    <div className="space-y-8">
      {/* Step 1: Plain-English AI Intake */}
      <section
        aria-labelledby="intake-heading"
        className="border border-[#E4E4E7] bg-white p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2
              id="intake-heading"
              className="text-sm font-semibold text-[#09090B]"
            >
              1. Describe Your Workload in Plain English{" "}
              <span className="font-normal text-[#52525B]">(Optional AI Parser)</span>
            </h2>
            <p className="mt-1 text-xs text-[#52525B]">
              Skip manual token estimates—describe your setup and review the
              extracted fields before any math runs.
            </p>
          </div>
          <button
            type="button"
            onClick={handleLoadSample}
            className="cursor-pointer font-mono text-xs underline underline-offset-4 text-[#09090B] hover:text-[#065F46]"
          >
            Load sample workload
          </button>
        </div>

        <form onSubmit={handleExtractFromPlainEnglish} className="mt-4 space-y-3">
          <div>
            <label htmlFor="plain-english-input" className="sr-only">
              Describe your LLM workload
            </label>
            <textarea
              id="plain-english-input"
              rows={3}
              maxLength={1500}
              value={plainText}
              onChange={(e) =>
                writeWorkloadStorage({ ...persisted, plainText: e.target.value })
              }
              placeholder='Example: "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."'
              className="w-full border border-[#D4D4D8] bg-[#FAFAF9] px-3.5 py-2.5 text-sm text-[#09090B] placeholder:text-[#71717A] focus:border-[#09090B] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-xs tabular-nums text-[#52525B]">
              {plainText.length} / 1,500 chars · Only this parser uses an LLM;
              cost math is 100% deterministic.
            </span>
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={intakeLoading}
                className="cursor-pointer border border-[#09090B] bg-[#09090B] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {intakeLoading ? "Extracting..." : "Extract Fields with AI"}
              </button>
            </div>
          </div>
        </form>

        {intakeNotice && (
          <div
            role="alert"
            className={`mt-4 border px-4 py-3 text-xs ${
              intakeNotice.type === "error"
                ? "border-[#B91C1C]/40 bg-[#FEF2F2] text-[#991B1B]"
                : "border-[#F59E0B]/50 bg-[#FFFBEB] text-[#92400E]"
            }`}
          >
            <p className="font-medium">{intakeNotice.message}</p>
            {assumptionsNote && (
              <p className="mt-1 text-[#78350F]">
                Assumptions: {assumptionsNote}
              </p>
            )}
          </div>
        )}
      </section>

      {/* Step 2: Manual / Reviewable Workload Lines */}
      <section
        ref={manualFormRef}
        aria-labelledby="workload-form-heading"
        className="border border-[#E4E4E7] bg-white p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E7] pb-4">
          <div>
            <h2
              id="workload-form-heading"
              className="text-sm font-semibold text-[#09090B]"
            >
              2. Workload Lines ({lines.length})
            </h2>
            <p className="mt-0.5 text-xs text-[#52525B]">
              Form state saves automatically in your browser across page
              reloads.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAddLine}
              className="cursor-pointer border border-[#D4D4D8] bg-white px-3 py-1.5 font-mono text-xs font-medium text-[#09090B] hover:border-[#09090B]"
            >
              + Add line
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="cursor-pointer border border-transparent px-2.5 py-1.5 font-mono text-xs text-[#52525B] hover:text-[#09090B]"
            >
              Reset
            </button>
          </div>
        </div>

        {needsReviewBeforeCalc && (
          <div className="mt-4 border border-[#F59E0B]/60 bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
            <strong>Review step:</strong> Check the highlighted{" "}
            <span className="font-mono uppercase">Inferred</span> values below,
            edit anything inaccurate, then click{" "}
            <strong>Calculate Cost Audit</strong>.
          </div>
        )}

        <form onSubmit={handleCalculateAudit} className="mt-5 space-y-5">
          {lines.map((line, index) => {
            const currentModel = MODEL_BY_ID[line.currentModelId];
            const activeProvider: ProviderId =
              currentModel?.provider ?? "openai";
            const providerModels = MODEL_CATALOG.filter(
              (m) => m.provider === activeProvider,
            );

            return (
              <fieldset
                key={line.id}
                className="border border-[#E4E4E7] bg-[#FAFAF9] p-4 sm:p-5"
              >
                <legend className="px-1 font-mono text-xs font-semibold uppercase tracking-wide text-[#52525B]">
                  Line {index + 1}
                </legend>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-[220px] flex-1">
                    <label
                      htmlFor={`${line.id}-label`}
                      className="block text-xs font-medium text-[#09090B]"
                    >
                      Workload Name
                    </label>
                    <input
                      id={`${line.id}-label`}
                      type="text"
                      required
                      maxLength={80}
                      value={line.label}
                      onChange={(e) =>
                        updateLineField(line.id, "label", e.target.value)
                      }
                      className="mt-1 w-full border border-[#D4D4D8] bg-white px-3 py-2 text-sm text-[#09090B] focus:border-[#09090B] focus:outline-none"
                    />
                  </div>

                  {lines.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveLine(line.id)}
                      className="cursor-pointer self-end border border-[#E4E4E7] bg-white px-3 py-2 font-mono text-xs text-[#B91C1C] hover:border-[#B91C1C]"
                    >
                      Remove
                    </button>
                  )}
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label
                      htmlFor={`${line.id}-provider`}
                      className="block text-xs font-medium text-[#09090B]"
                    >
                      Current Provider
                      {line.inferredFields.includes("currentModelId") && (
                        <InferredBadge />
                      )}
                    </label>
                    <select
                      id={`${line.id}-provider`}
                      value={activeProvider}
                      onChange={(e) =>
                        handleProviderChange(
                          line.id,
                          e.target.value as ProviderId,
                        )
                      }
                      className="mt-1 w-full border border-[#D4D4D8] bg-white px-3 py-2 text-sm text-[#09090B] focus:border-[#09090B] focus:outline-none"
                    >
                      {PROVIDERS.map((p) => (
                        <option key={p} value={p}>
                          {PROVIDER_LABELS[p]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`${line.id}-model`}
                      className="block text-xs font-medium text-[#09090B]"
                    >
                      Current Model
                      {line.inferredFields.includes("currentModelId") && (
                        <InferredBadge />
                      )}
                    </label>
                    <select
                      id={`${line.id}-model`}
                      value={line.currentModelId}
                      onChange={(e) =>
                        updateLineField(
                          line.id,
                          "currentModelId",
                          e.target.value,
                          "currentModelId",
                        )
                      }
                      className="mt-1 w-full border border-[#D4D4D8] bg-white px-3 py-2 text-sm text-[#09090B] focus:border-[#09090B] focus:outline-none"
                    >
                      {providerModels.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} (${m.inputPer1M}/${m.outputPer1M} per 1M)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`${line.id}-requests`}
                      className="block text-xs font-medium text-[#09090B]"
                    >
                      Requests / Month
                      {line.inferredFields.includes("requestsPerMonth") && (
                        <InferredBadge />
                      )}
                    </label>
                    <input
                      id={`${line.id}-requests`}
                      type="number"
                      min={1}
                      max={1_000_000_000}
                      required
                      value={line.requestsPerMonth}
                      onChange={(e) =>
                        updateLineField(
                          line.id,
                          "requestsPerMonth",
                          Math.max(1, Number(e.target.value) || 0),
                          "requestsPerMonth",
                        )
                      }
                      className="mt-1 w-full border border-[#D4D4D8] bg-white px-3 py-2 font-mono text-sm tabular-nums text-[#09090B] focus:border-[#09090B] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`${line.id}-in-tokens`}
                      className="block text-xs font-medium text-[#09090B]"
                    >
                      Avg Input Tokens / Req
                      {line.inferredFields.includes("avgInputTokens") && (
                        <InferredBadge />
                      )}
                    </label>
                    <input
                      id={`${line.id}-in-tokens`}
                      type="number"
                      min={1}
                      max={1_000_000}
                      required
                      value={line.avgInputTokens}
                      onChange={(e) =>
                        updateLineField(
                          line.id,
                          "avgInputTokens",
                          Math.max(1, Number(e.target.value) || 0),
                          "avgInputTokens",
                        )
                      }
                      className="mt-1 w-full border border-[#D4D4D8] bg-white px-3 py-2 font-mono text-sm tabular-nums text-[#09090B] focus:border-[#09090B] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`${line.id}-out-tokens`}
                      className="block text-xs font-medium text-[#09090B]"
                    >
                      Avg Output Tokens / Req
                      {line.inferredFields.includes("avgOutputTokens") && (
                        <InferredBadge />
                      )}
                    </label>
                    <input
                      id={`${line.id}-out-tokens`}
                      type="number"
                      min={1}
                      max={500_000}
                      required
                      value={line.avgOutputTokens}
                      onChange={(e) =>
                        updateLineField(
                          line.id,
                          "avgOutputTokens",
                          Math.max(1, Number(e.target.value) || 0),
                          "avgOutputTokens",
                        )
                      }
                      className="mt-1 w-full border border-[#D4D4D8] bg-white px-3 py-2 font-mono text-sm tabular-nums text-[#09090B] focus:border-[#09090B] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`${line.id}-task`}
                      className="block text-xs font-medium text-[#09090B]"
                    >
                      Task Type
                      {line.inferredFields.includes("taskType") && (
                        <InferredBadge />
                      )}
                    </label>
                    <select
                      id={`${line.id}-task`}
                      value={line.taskType}
                      onChange={(e) =>
                        updateLineField(
                          line.id,
                          "taskType",
                          e.target.value as TaskType,
                          "taskType",
                        )
                      }
                      className="mt-1 w-full border border-[#D4D4D8] bg-white px-3 py-2 text-sm text-[#09090B] focus:border-[#09090B] focus:outline-none"
                    >
                      {(Object.keys(TASK_TYPE_LABELS) as TaskType[]).map(
                        (t) => (
                          <option key={t} value={t}>
                            {TASK_TYPE_LABELS[t]}
                          </option>
                        ),
                      )}
                    </select>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor={`${line.id}-quality`}
                      className="block text-xs font-medium text-[#09090B]"
                    >
                      Quality Requirement
                      {line.inferredFields.includes("qualityRequirement") && (
                        <InferredBadge />
                      )}
                    </label>
                    <select
                      id={`${line.id}-quality`}
                      value={line.qualityRequirement}
                      onChange={(e) =>
                        updateLineField(
                          line.id,
                          "qualityRequirement",
                          e.target.value as QualityRequirement,
                          "qualityRequirement",
                        )
                      }
                      className="mt-1 w-full border border-[#D4D4D8] bg-white px-3 py-2 text-sm text-[#09090B] focus:border-[#09090B] focus:outline-none"
                    >
                      {QUALITY_OPTIONS.map((q) => (
                        <option key={q.value} value={q.value}>
                          {q.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor={`${line.id}-prefix`}
                        className="text-xs font-medium text-[#09090B]"
                      >
                        Repeated Prefix Share
                        {line.inferredFields.includes("repeatedPrefixShare") && (
                          <InferredBadge />
                        )}
                      </label>
                      <span className="font-mono text-xs tabular-nums text-[#09090B]">
                        {Math.round(line.repeatedPrefixShare * 100)}%
                      </span>
                    </div>
                    <input
                      id={`${line.id}-prefix`}
                      type="range"
                      min={0}
                      max={95}
                      step={5}
                      value={Math.round(line.repeatedPrefixShare * 100)}
                      onChange={(e) =>
                        updateLineField(
                          line.id,
                          "repeatedPrefixShare",
                          Number(e.target.value) / 100,
                          "repeatedPrefixShare",
                        )
                      }
                      className="mt-2.5 w-full accent-[#065F46]"
                    />
                    <p className="mt-0.5 text-[11px] text-[#52525B]">
                      System prompt / shared RAG prefix (for caching)
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor={`${line.id}-batch`}
                        className="text-xs font-medium text-[#09090B]"
                      >
                        Can Wait 24h (Batch)
                        {line.inferredFields.includes("batchEligibleShare") && (
                          <InferredBadge />
                        )}
                      </label>
                      <span className="font-mono text-xs tabular-nums text-[#09090B]">
                        {Math.round(line.batchEligibleShare * 100)}%
                      </span>
                    </div>
                    <input
                      id={`${line.id}-batch`}
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={Math.round(line.batchEligibleShare * 100)}
                      onChange={(e) =>
                        updateLineField(
                          line.id,
                          "batchEligibleShare",
                          Number(e.target.value) / 100,
                          "batchEligibleShare",
                        )
                      }
                      className="mt-2.5 w-full accent-[#065F46]"
                    />
                    <p className="mt-0.5 text-[11px] text-[#52525B]">
                      Async jobs tolerant of up to 24h turnaround
                    </p>
                  </div>
                </div>
              </fieldset>
            );
          })}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E4E7] pt-4">
            <p className="text-xs text-[#52525B]">
              No login required. Results compute deterministically from
              published per-token pricing.
            </p>
            <button
              type="submit"
              className="cursor-pointer border border-[#065F46] bg-[#065F46] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#047857]"
            >
              Calculate Cost Audit
            </button>
          </div>
        </form>
      </section>

      {/* Step 3: Results Ledger */}
      {report && (
        <>
          <ResultsLedger
            report={report}
            onJumpToSave={() =>
              saveSectionRef.current?.scrollIntoView({ behavior: "smooth" })
            }
          />
          <section
            ref={saveSectionRef}
            aria-labelledby="save-report-heading"
            className="border border-dashed border-[#D4D4D8] bg-white p-5 sm:p-6"
          >
            <h3
              id="save-report-heading"
              className="text-sm font-semibold text-[#09090B]"
            >
              Save &amp; Share Report (Next Module)
            </h3>
            <p className="mt-1 text-xs text-[#52525B]">
              Postgres persistence, transactional email link delivery via
              Resend, and dynamic public Open Graph sharing (`/r/[id]`) are the
              next build milestone.
            </p>
          </section>
        </>
      )}
    </div>
  );
}
