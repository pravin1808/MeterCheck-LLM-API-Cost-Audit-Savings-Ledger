"use client";

import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Copy,
  FileSpreadsheet,
  MessageSquareText,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Upload,
} from "lucide-react";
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
import {
  SAMPLE_ANTHROPIC_CSV,
  SAMPLE_OPENAI_CSV,
  parseUsageCsv,
} from "@/lib/import/csv";
import type { InferredFieldName } from "@/lib/intake/schema";
import { ResultsLedger } from "./ResultsLedger";
import { SaveReportPanel } from "./SaveReportPanel";
import { LiveSpotCheckPanel } from "./LiveSpotCheckPanel";

const STORAGE_KEY = "metercheck:workload-state:v1";

type InputTab = "plain_english" | "manual" | "import_csv";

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

const VOLUME_PRESETS = [
  { label: "10k", value: 10_000 },
  { label: "50k", value: 50_000 },
  { label: "200k", value: 200_000 },
  { label: "1M", value: 1_000_000 },
];

const TOKEN_PRESETS = [
  { label: "Short 500/150", inTokens: 500, outTokens: 150 },
  { label: "Chat 2k/350", inTokens: 2_000, outTokens: 350 },
  { label: "RAG 6k/450", inTokens: 6_000, outTokens: 450 },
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

const SCENARIO_PRESETS: Array<{
  id: string;
  title: string;
  plainText: string;
  lines: EditableWorkloadLine[];
}> = [
  {
    id: "saas-support",
    title: "SaaS Support + Tagging",
    plainText:
      "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.",
    lines: DEFAULT_LINES,
  },
  {
    id: "rag-code",
    title: "RAG Docs + Code Review",
    plainText:
      "We run a developer RAG assistant on Claude Opus with 60k queries/month and 6k shared context tokens, plus an overnight PR summary job of 15k code diffs.",
    lines: [
      {
        id: "preset-rag-1",
        label: "Developer Docs RAG",
        currentModelId: "claude-opus-5-5",
        requestsPerMonth: 60_000,
        avgInputTokens: 6_000,
        avgOutputTokens: 450,
        taskType: "rag_qa",
        qualityRequirement: "good_enough",
        repeatedPrefixShare: 0.75,
        batchEligibleShare: 0,
        inferredFields: [],
      },
      {
        id: "preset-rag-2",
        label: "Nightly PR Summariser",
        currentModelId: "claude-sonnet-5-5",
        requestsPerMonth: 15_000,
        avgInputTokens: 4_500,
        avgOutputTokens: 600,
        taskType: "code_generation",
        qualityRequirement: "good_enough",
        repeatedPrefixShare: 0.35,
        batchEligibleShare: 1,
        inferredFields: [],
      },
    ],
  },
  {
    id: "lean-stack",
    title: "Already Lean Stack",
    plainText:
      "Small internal Slack classifier running 8k short requests a month on Nemotron 3.5 Lightning 30B.",
    lines: [
      {
        id: "preset-lean-1",
        label: "Internal Slack Tagger",
        currentModelId: "nemotron-3.5-lightning-30b",
        requestsPerMonth: 8_000,
        avgInputTokens: 600,
        avgOutputTokens: 80,
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixShare: 0,
        batchEligibleShare: 0,
        inferredFields: [],
      },
    ],
  },
];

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

function estimateLineMonthlyBaseline(line: EditableWorkloadLine): number {
  const model = MODEL_BY_ID[line.currentModelId];
  if (!model) return 0;
  const reqs = Math.max(0, line.requestsPerMonth);
  const inM = (reqs * Math.max(0, line.avgInputTokens)) / 1_000_000;
  const outM = (reqs * Math.max(0, line.avgOutputTokens)) / 1_000_000;
  return inM * model.inputPer1M + outM * model.outputPer1M;
}

function formatUsd(amount: number): string {
  return `$${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function InferredBadge() {
  return (
    <span className="ml-1.5 rounded border border-[#F59E0B]/50 bg-[#FFFBEB] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wide text-[#B45309]">
      Inferred
    </span>
  );
}

export function MeterCheckWorkspace() {
  const persisted = useSyncExternalStore(
    subscribeWorkloadStorage,
    getWorkloadSnapshot,
    getServerWorkloadSnapshot,
  );
  const { plainText, lines, hasCalculated } = persisted;

  const [activeTab, setActiveTab] = useState<InputTab>("plain_english");
  const [expandedLineId, setExpandedLineId] = useState<string>(
    lines[0]?.id ?? "line-1",
  );
  const [csvText, setCsvText] = useState("");
  const [needsReviewBeforeCalc, setNeedsReviewBeforeCalc] = useState(false);
  const [assumptionsNote, setAssumptionsNote] = useState<string | null>(null);
  const [intakeLoading, setIntakeLoading] = useState(false);
  const [intakeNotice, setIntakeNotice] = useState<{
    type: "error" | "info";
    message: string;
  } | null>(null);

  const saveSectionRef = useRef<HTMLDivElement>(null);

  const samplePreviewReport: CostReport = useMemo(
    () => calculateCostReport(DEFAULT_LINES),
    [],
  );

  const report: CostReport | null = useMemo(() => {
    if (!hasCalculated || lines.length === 0) return null;
    try {
      return calculateCostReport(lines);
    } catch {
      return null;
    }
  }, [hasCalculated, lines]);

  const liveDraftMonthlyTotal = useMemo(
    () =>
      lines.reduce(
        (sum, line) => sum + estimateLineMonthlyBaseline(line),
        0,
      ),
    [lines],
  );

  function updateLineFields(
    lineId: string,
    patch: Partial<EditableWorkloadLine>,
    clearInferredKeys: InferredFieldName[] = [],
  ) {
    const clearSet = new Set(clearInferredKeys);
    const nextLines = lines.map((line) => {
      if (line.id !== lineId) return line;
      const nextInferred =
        clearSet.size > 0
          ? line.inferredFields.filter((item) => !clearSet.has(item))
          : line.inferredFields;
      return {
        ...line,
        ...patch,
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
    updateLineFields(
      lineId,
      { currentModelId: defaultModel.id },
      ["currentModelId"],
    );
  }

  function handleAddLine() {
    const next = createBlankLine(lines.length + 1);
    writeWorkloadStorage({
      ...persisted,
      lines: [...lines, next],
    });
    setExpandedLineId(next.id);
    setActiveTab("manual");
  }

  function handleDuplicateLine(line: EditableWorkloadLine) {
    const copy: EditableWorkloadLine = {
      ...line,
      id: `line-${Date.now()}-copy`,
      label: `${line.label} (Copy)`,
      inferredFields: [],
    };
    writeWorkloadStorage({
      ...persisted,
      lines: [...lines, copy],
    });
    setExpandedLineId(copy.id);
  }

  function handleRemoveLine(lineId: string) {
    if (lines.length <= 1) return;
    const remaining = lines.filter((l) => l.id !== lineId);
    writeWorkloadStorage({
      ...persisted,
      lines: remaining,
    });
    if (expandedLineId === lineId) {
      setExpandedLineId(remaining[0]?.id ?? "");
    }
  }

  function handleApplyScenario(presetId: string) {
    const preset = SCENARIO_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    writeWorkloadStorage({
      plainText: preset.plainText,
      lines: preset.lines,
      hasCalculated: true,
    });
    setExpandedLineId(preset.lines[0]?.id ?? "");
    setIntakeNotice({
      type: "info",
      message: `Loaded "${preset.title}". Switch to the Manual tab anytime to tweak individual numbers.`,
    });
    setAssumptionsNote(null);
    setNeedsReviewBeforeCalc(false);
  }

  function handleReset() {
    setNeedsReviewBeforeCalc(false);
    setAssumptionsNote(null);
    setIntakeNotice(null);
    setCsvText("");
    setExpandedLineId(DEFAULT_LINES[0].id);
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
            "AI extraction failed. Switched to manual workload entry.",
        });
        setActiveTab("manual");
        return;
      }

      const extracted: EditableWorkloadLine[] = payload.data.lines.map(
        (item, idx) => ({
          ...item,
          id: `ai-line-${Date.now()}-${idx}`,
          inferredFields: item.inferredFields ?? [],
        }),
      );

      writeWorkloadStorage({
        plainText,
        lines: extracted,
        hasCalculated: false,
      });
      setExpandedLineId(extracted[0]?.id ?? "");
      setActiveTab("manual");
      setNeedsReviewBeforeCalc(true);
      setAssumptionsNote(payload.data.assumptionsNote ?? null);
      setIntakeNotice({
        type: "info",
        message: `Extracted ${extracted.length} workload ${
          extracted.length === 1 ? "line" : "lines"
        }. Review the Inferred values, then confirm calculation.`,
      });
    } catch {
      setIntakeNotice({
        type: "error",
        message:
          "Network error calling AI intake. Switched to manual workload entry.",
      });
      setActiveTab("manual");
    } finally {
      setIntakeLoading(false);
    }
  }

  function handleCsvTextImport(rawCsv: string) {
    setIntakeNotice(null);
    setAssumptionsNote(null);
    const parsed = parseUsageCsv(rawCsv);
    if (!parsed.ok) {
      setIntakeNotice({
        type: "error",
        message: parsed.message,
      });
      return;
    }

    writeWorkloadStorage({
      ...persisted,
      lines: parsed.lines,
      hasCalculated: false,
    });
    setExpandedLineId(parsed.lines[0]?.id ?? "");
    setActiveTab("manual");
    setNeedsReviewBeforeCalc(true);
    const scaleNote = parsed.scaledToMonthly
      ? `Observed ${parsed.distinctDays} day(s) in ${parsed.sourceFormat.toUpperCase()} export—scaled to a 30-day run rate.`
      : `Imported ${parsed.distinctDays} days from ${parsed.sourceFormat.toUpperCase()} usage CSV.`;
    setAssumptionsNote(scaleNote);
    setIntakeNotice({
      type: "info",
      message: `Imported ${parsed.lines.length} model ${
        parsed.lines.length === 1 ? "line" : "lines"
      } from CSV. Review task types & batch shares before calculating.`,
    });
  }

  function handleCsvFileUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      setCsvText(content);
      handleCsvTextImport(content);
    };
    reader.readAsText(file);
  }

  function handleCalculateAudit(event?: React.FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    setNeedsReviewBeforeCalc(false);
    writeWorkloadStorage({ ...persisted, hasCalculated: true });
  }

  const totalInferredCount = lines.reduce(
    (sum, l) => sum + l.inferredFields.length,
    0,
  );

  return (
    <div className="grid items-start gap-6 lg:grid-cols-12">
      {/* LEFT COLUMN: Compact Tabbed Input Studio */}
      <div className="rounded-lg border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:sticky lg:top-20 lg:col-span-5">
        {/* Segmented Mode Switcher */}
        <div
          className="grid grid-cols-3 border-b border-[#E2E8F0] bg-[#F8FAFC] p-1"
          role="tablist"
          aria-label="Workload input method"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "plain_english"}
            onClick={() => setActiveTab("plain_english")}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors ${
              activeTab === "plain_english"
                ? "bg-white text-[#0F172A] shadow-xs"
                : "text-[#475569] hover:text-[#0F172A]"
            }`}
          >
            <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Plain English</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "manual"}
            onClick={() => setActiveTab("manual")}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors ${
              activeTab === "manual"
                ? "bg-white text-[#0F172A] shadow-xs"
                : "text-[#475569] hover:text-[#0F172A]"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Manual ({lines.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "import_csv"}
            onClick={() => setActiveTab("import_csv")}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors ${
              activeTab === "import_csv"
                ? "bg-white text-[#0F172A] shadow-xs"
                : "text-[#475569] hover:text-[#0F172A]"
            }`}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Import CSV</span>
          </button>
        </div>

        {/* Shared Alert Banner */}
        {intakeNotice && (
          <div
            role="alert"
            className={`mx-4 mt-4 rounded-md border px-3.5 py-2.5 text-xs ${
              intakeNotice.type === "error"
                ? "border-[#BE123C]/30 bg-[#FFF1F2] text-[#9F1239]"
                : "border-[#F59E0B]/40 bg-[#FFFBEB] text-[#92400E]"
            }`}
          >
            <p className="font-medium">{intakeNotice.message}</p>
            {assumptionsNote && (
              <p className="mt-1 text-[11px] opacity-90">{assumptionsNote}</p>
            )}
          </div>
        )}

        {/* TAB 1: PLAIN ENGLISH */}
        {activeTab === "plain_english" && (
          <div className="p-4 sm:p-5">
            <form onSubmit={handleExtractFromPlainEnglish} className="space-y-3.5">
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <label
                    htmlFor="plain-english-input"
                    className="text-xs font-semibold text-[#0F172A]"
                  >
                    Describe your models &amp; monthly traffic
                  </label>
                  <span className="font-mono text-[11px] tabular-nums text-[#475569]">
                    {plainText.length}/1,500
                  </span>
                </div>
                <textarea
                  id="plain-english-input"
                  rows={4}
                  maxLength={1500}
                  value={plainText}
                  onChange={(e) =>
                    writeWorkloadStorage({
                      ...persisted,
                      plainText: e.target.value,
                    })
                  }
                  placeholder='Example: "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."'
                  className="mt-1.5 w-full rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#0F172A] focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={intakeLoading}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-[#0F172A] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#1E293B] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span>
                  {intakeLoading
                    ? "Extracting structured fields..."
                    : "Extract & Review Fields"}
                </span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              <p className="text-[11px] text-[#475569]">
                AI parses your text only; you inspect inferred fields before any
                cost math runs.
              </p>
            </form>

            <div className="mt-5 border-t border-[#E2E8F0] pt-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#475569]">
                Or test a realistic scenario instantly
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {SCENARIO_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyScenario(preset.id)}
                    className="cursor-pointer rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 font-mono text-[11px] text-[#0F172A] transition-colors hover:border-[#0F172A] hover:bg-white"
                  >
                    {preset.title}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: COMPACT MANUAL EDITOR */}
        {activeTab === "manual" && (
          <form onSubmit={handleCalculateAudit} className="p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono text-xs font-semibold tabular-nums text-[#0F172A]">
                  Est. Current: {formatUsd(liveDraftMonthlyTotal)}/mo
                </span>
                {totalInferredCount > 0 && (
                  <span className="ml-2 font-mono text-[11px] text-[#B45309]">
                    ({totalInferredCount} inferred)
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleAddLine}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 font-mono text-xs font-medium text-[#0F172A] hover:border-[#0F172A]"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  <span>Add</span>
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  title="Reset workload to defaults"
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 font-mono text-xs text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {lines.map((line, index) => {
                const currentModel = MODEL_BY_ID[line.currentModelId];
                const activeProvider: ProviderId =
                  currentModel?.provider ?? "openai";
                const providerModels = MODEL_CATALOG.filter(
                  (m) => m.provider === activeProvider,
                );
                const isExpanded = expandedLineId === line.id;
                const lineBaselineMonthly = estimateLineMonthlyBaseline(line);
                const prefixTokensPerReq = Math.round(
                  line.avgInputTokens * line.repeatedPrefixShare,
                );
                const minCacheTokens =
                  currentModel?.minCachePrefixTokens ?? 1024;
                const supportsCaching =
                  currentModel?.cachedReadPer1M !== null &&
                  currentModel?.cachedReadPer1M !== undefined;

                return (
                  <div
                    key={line.id}
                    className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC]"
                  >
                    {/* Compact Summary Header */}
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedLineId(isExpanded ? "" : line.id)
                      }
                      className="flex w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-left"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-semibold text-[#475569]">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <span className="truncate text-xs font-semibold text-[#0F172A]">
                            {line.label}
                          </span>
                          {line.inferredFields.length > 0 && (
                            <span className="rounded bg-[#FFFBEB] px-1.5 py-0.5 font-mono text-[10px] text-[#B45309]">
                              {line.inferredFields.length} inferred
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate font-mono text-[11px] text-[#475569]">
                          {currentModel?.name ?? line.currentModelId} ·{" "}
                          {line.requestsPerMonth.toLocaleString()} reqs ·{" "}
                          <strong className="text-[#0F172A]">
                            {formatUsd(lineBaselineMonthly)}/mo
                          </strong>
                        </p>
                      </div>
                      {isExpanded ? (
                        <ChevronUp
                          className="h-4 w-4 shrink-0 text-[#475569]"
                          aria-hidden="true"
                        />
                      ) : (
                        <ChevronDown
                          className="h-4 w-4 shrink-0 text-[#475569]"
                          aria-hidden="true"
                        />
                      )}
                    </button>

                    {/* Expanded Field Controls */}
                    {isExpanded && (
                      <div className="space-y-3 border-t border-[#E2E8F0] bg-white p-3.5">
                        <div className="flex items-end gap-2">
                          <div className="flex-1">
                            <label
                              htmlFor={`${line.id}-label`}
                              className="block text-[11px] font-medium text-[#0F172A]"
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
                                updateLineFields(line.id, {
                                  label: e.target.value,
                                })
                              }
                              className="mt-1 w-full rounded border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() => handleDuplicateLine(line)}
                            title="Duplicate line"
                            className="cursor-pointer rounded border border-[#CBD5E1] p-1.5 text-[#475569] hover:border-[#0F172A] hover:text-[#0F172A]"
                          >
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>

                          {lines.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveLine(line.id)}
                              title="Remove line"
                              className="cursor-pointer rounded border border-[#CBD5E1] p-1.5 text-[#BE123C] hover:border-[#BE123C]"
                            >
                              <Trash2
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            </button>
                          )}
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor={`${line.id}-provider`}
                              className="block text-[11px] font-medium text-[#0F172A]"
                            >
                              Provider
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
                              className="mt-1 w-full rounded border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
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
                              className="block text-[11px] font-medium text-[#0F172A]"
                            >
                              Model
                              {line.inferredFields.includes("currentModelId") && (
                                <InferredBadge />
                              )}
                            </label>
                            <select
                              id={`${line.id}-model`}
                              value={line.currentModelId}
                              onChange={(e) =>
                                updateLineFields(
                                  line.id,
                                  { currentModelId: e.target.value },
                                  ["currentModelId"],
                                )
                              }
                              className="mt-1 w-full rounded border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
                            >
                              {providerModels.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.name} (${m.inputPer1M}/${m.outputPer1M})
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label
                              htmlFor={`${line.id}-task`}
                              className="block text-[11px] font-medium text-[#0F172A]"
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
                                updateLineFields(
                                  line.id,
                                  { taskType: e.target.value as TaskType },
                                  ["taskType"],
                                )
                              }
                              className="mt-1 w-full rounded border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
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

                          <div>
                            <label
                              htmlFor={`${line.id}-quality`}
                              className="block text-[11px] font-medium text-[#0F172A]"
                            >
                              Quality Need
                              {line.inferredFields.includes(
                                "qualityRequirement",
                              ) && <InferredBadge />}
                            </label>
                            <select
                              id={`${line.id}-quality`}
                              value={line.qualityRequirement}
                              onChange={(e) =>
                                updateLineFields(
                                  line.id,
                                  {
                                    qualityRequirement: e.target
                                      .value as QualityRequirement,
                                  },
                                  ["qualityRequirement"],
                                )
                              }
                              className="mt-1 w-full rounded border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
                            >
                              {QUALITY_OPTIONS.map((q) => (
                                <option key={q.value} value={q.value}>
                                  {q.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <label
                              htmlFor={`${line.id}-requests`}
                              className="text-[11px] font-medium text-[#0F172A]"
                            >
                              Requests / Month
                              {line.inferredFields.includes(
                                "requestsPerMonth",
                              ) && <InferredBadge />}
                            </label>
                            <div className="flex gap-1">
                              {VOLUME_PRESETS.map((vp) => (
                                <button
                                  key={vp.label}
                                  type="button"
                                  onClick={() =>
                                    updateLineFields(
                                      line.id,
                                      { requestsPerMonth: vp.value },
                                      ["requestsPerMonth"],
                                    )
                                  }
                                  className="cursor-pointer rounded border border-[#E2E8F0] px-1.5 py-0.5 font-mono text-[10px] text-[#475569] hover:border-[#0F172A] hover:text-[#0F172A]"
                                >
                                  {vp.label}
                                </button>
                              ))}
                            </div>
                          </div>
                          <input
                            id={`${line.id}-requests`}
                            type="number"
                            min={1}
                            max={1_000_000_000}
                            required
                            value={line.requestsPerMonth}
                            onChange={(e) =>
                              updateLineFields(
                                line.id,
                                {
                                  requestsPerMonth: Math.max(
                                    1,
                                    Number(e.target.value) || 0,
                                  ),
                                },
                                ["requestsPerMonth"],
                              )
                            }
                            className="mt-1 w-full rounded border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <span className="text-[11px] font-medium text-[#0F172A]">
                              Avg Tokens / Req
                            </span>
                            <div className="flex flex-wrap gap-1">
                              {TOKEN_PRESETS.map((tp) => (
                                <button
                                  key={tp.label}
                                  type="button"
                                  onClick={() =>
                                    updateLineFields(
                                      line.id,
                                      {
                                        avgInputTokens: tp.inTokens,
                                        avgOutputTokens: tp.outTokens,
                                      },
                                      ["avgInputTokens", "avgOutputTokens"],
                                    )
                                  }
                                  className="cursor-pointer rounded border border-[#E2E8F0] px-1.5 py-0.5 font-mono text-[10px] text-[#475569] hover:border-[#0F172A] hover:text-[#0F172A]"
                                >
                                  {tp.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2.5">
                            <div>
                              <label
                                htmlFor={`${line.id}-in-tokens`}
                                className="block text-[11px] text-[#475569]"
                              >
                                Input Tokens
                                {line.inferredFields.includes(
                                  "avgInputTokens",
                                ) && <InferredBadge />}
                              </label>
                              <input
                                id={`${line.id}-in-tokens`}
                                type="number"
                                min={1}
                                max={1_000_000}
                                required
                                value={line.avgInputTokens}
                                onChange={(e) =>
                                  updateLineFields(
                                    line.id,
                                    {
                                      avgInputTokens: Math.max(
                                        1,
                                        Number(e.target.value) || 0,
                                      ),
                                    },
                                    ["avgInputTokens"],
                                  )
                                }
                                className="mt-1 w-full rounded border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor={`${line.id}-out-tokens`}
                                className="block text-[11px] text-[#475569]"
                              >
                                Output Tokens
                                {line.inferredFields.includes(
                                  "avgOutputTokens",
                                ) && <InferredBadge />}
                              </label>
                              <input
                                id={`${line.id}-out-tokens`}
                                type="number"
                                min={1}
                                max={500_000}
                                required
                                value={line.avgOutputTokens}
                                onChange={(e) =>
                                  updateLineFields(
                                    line.id,
                                    {
                                      avgOutputTokens: Math.max(
                                        1,
                                        Number(e.target.value) || 0,
                                      ),
                                    },
                                    ["avgOutputTokens"],
                                  )
                                }
                                className="mt-1 w-full rounded border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="grid gap-3 pt-1 sm:grid-cols-2">
                          <div>
                            <div className="flex items-center justify-between text-[11px]">
                              <label
                                htmlFor={`${line.id}-prefix`}
                                className="font-medium text-[#0F172A]"
                              >
                                Repeated Prefix
                                {line.inferredFields.includes(
                                  "repeatedPrefixShare",
                                ) && <InferredBadge />}
                              </label>
                              <span className="font-mono tabular-nums text-[#0F172A]">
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
                                updateLineFields(
                                  line.id,
                                  {
                                    repeatedPrefixShare:
                                      Number(e.target.value) / 100,
                                  },
                                  ["repeatedPrefixShare"],
                                )
                              }
                              className="mt-1.5 w-full accent-[#065F46]"
                            />
                            <p className="font-mono text-[10px] text-[#475569]">
                              {!supportsCaching ? (
                                "Model omits cache rate"
                              ) : line.repeatedPrefixShare === 0 ? (
                                "For caching math"
                              ) : prefixTokensPerReq >= minCacheTokens ? (
                                <span className="text-[#065F46]">
                                  {prefixTokensPerReq.toLocaleString()} tok
                                  eligible (&ge;{minCacheTokens})
                                </span>
                              ) : (
                                <span className="text-[#B45309]">
                                  {prefixTokensPerReq.toLocaleString()} tok
                                  (&lt;{minCacheTokens} min)
                                </span>
                              )}
                            </p>
                          </div>

                          <div>
                            <div className="flex items-center justify-between text-[11px]">
                              <label
                                htmlFor={`${line.id}-batch`}
                                className="font-medium text-[#0F172A]"
                              >
                                Can Wait 24h
                                {line.inferredFields.includes(
                                  "batchEligibleShare",
                                ) && <InferredBadge />}
                              </label>
                              <span className="font-mono tabular-nums text-[#0F172A]">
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
                                updateLineFields(
                                  line.id,
                                  {
                                    batchEligibleShare:
                                      Number(e.target.value) / 100,
                                  },
                                  ["batchEligibleShare"],
                                )
                              }
                              className="mt-1.5 w-full accent-[#065F46]"
                            />
                            <p className="font-mono text-[10px] text-[#475569]">
                              Batch API eligible
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <button
              type="submit"
              className="mt-4 flex w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-[#065F46] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#047857]"
            >
              <span>Calculate Cost Audit</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </form>
        )}

        {/* TAB 3: USAGE CSV IMPORT (BONUS #2) */}
        {activeTab === "import_csv" && (
          <div className="space-y-4 p-4 sm:p-5">
            <div>
              <h2 className="text-xs font-semibold text-[#0F172A]">
                Import OpenAI or Anthropic Usage CSV
              </h2>
              <p className="mt-1 text-xs text-[#475569]">
                Upload a billing/usage CSV exported from your OpenAI or
                Anthropic console—we aggregate per model and scale partial
                exports to 30 days.
              </p>
            </div>

            <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-4 text-center transition-colors hover:border-[#0F172A]">
              <FileSpreadsheet
                className="h-5 w-5 text-[#475569]"
                aria-hidden="true"
              />
              <span className="text-xs font-medium text-[#0F172A]">
                Choose a `.csv` usage export
              </span>
              <span className="font-mono text-[11px] text-[#475569]">
                Parsed locally in your browser
              </span>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleCsvFileUpload}
                className="sr-only"
              />
            </label>

            <div>
              <label
                htmlFor="csv-paste-input"
                className="block text-[11px] font-medium text-[#0F172A]"
              >
                Or paste CSV rows directly
              </label>
              <textarea
                id="csv-paste-input"
                rows={4}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder="date,model,requests,input_tokens,output_tokens&#10;2026-12-01,gpt-6.3-astra,1400,2800000,490000"
                className="mt-1 w-full rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 font-mono text-[11px] text-[#0F172A] focus:border-[#0F172A] focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleCsvTextImport(csvText)}
                className="mt-2 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E293B]"
              >
                <span>Parse &amp; Load CSV Rows</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="border-t border-[#E2E8F0] pt-3">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#475569]">
                Sample exports (1-click test)
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setCsvText(SAMPLE_OPENAI_CSV);
                    handleCsvTextImport(SAMPLE_OPENAI_CSV);
                  }}
                  className="cursor-pointer rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 font-mono text-[11px] text-[#0F172A] hover:border-[#0F172A] hover:bg-white"
                >
                  Load OpenAI Sample CSV
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCsvText(SAMPLE_ANTHROPIC_CSV);
                    handleCsvTextImport(SAMPLE_ANTHROPIC_CSV);
                  }}
                  className="cursor-pointer rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 font-mono text-[11px] text-[#0F172A] hover:border-[#0F172A] hover:bg-white"
                >
                  Load Anthropic Sample CSV
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* RIGHT COLUMN: Review Gate, Sample Preview, or Live Results */}
      <div className="space-y-5 lg:col-span-7">
        {needsReviewBeforeCalc ? (
          <div className="rounded-lg border-2 border-[#F59E0B] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-6">
            <div className="flex items-start gap-3 border-b border-[#E2E8F0] pb-4">
              <AlertTriangle
                className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]"
                aria-hidden="true"
              />
              <div>
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#B45309]">
                  Step 2 · Human Review Required
                </p>
                <h2 className="mt-0.5 text-base font-semibold text-[#0F172A]">
                  Review extracted workload before calculating savings
                </h2>
                <p className="mt-1 text-xs text-[#475569]">
                  Edit any line on the left where fields are marked{" "}
                  <span className="rounded bg-[#FFFBEB] px-1 font-mono text-[#B45309]">
                    Inferred
                  </span>
                  , then run the deterministic cost engine.
                </p>
              </div>
            </div>

            <div className="mt-4 divide-y divide-[#E2E8F0] rounded-md border border-[#E2E8F0] bg-[#F8FAFC]">
              {lines.map((line, i) => {
                const m = MODEL_BY_ID[line.currentModelId];
                return (
                  <div
                    key={line.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#0F172A]">
                        {i + 1}. {line.label}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-[#475569]">
                        {m?.name ?? line.currentModelId} ·{" "}
                        {line.requestsPerMonth.toLocaleString()} req/mo ·{" "}
                        {line.avgInputTokens} in / {line.avgOutputTokens} out ·{" "}
                        {TASK_TYPE_LABELS[line.taskType]}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab("manual");
                        setExpandedLineId(line.id);
                      }}
                      className="cursor-pointer rounded border border-[#CBD5E1] bg-white px-2.5 py-1 font-mono text-[11px] text-[#0F172A] hover:border-[#0F172A]"
                    >
                      Edit Line
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono text-xs text-[#475569]">
                Est. current baseline:{" "}
                <strong className="text-[#0F172A]">
                  {formatUsd(liveDraftMonthlyTotal)}/mo
                </strong>
              </span>
              <button
                type="button"
                onClick={() => handleCalculateAudit()}
                className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-[#065F46] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#047857]"
              >
                <span>Confirm &amp; Calculate Savings</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : report ? (
          <>
            <ResultsLedger
              report={report}
              onJumpToSave={() =>
                saveSectionRef.current?.scrollIntoView({ behavior: "smooth" })
              }
            />
            <section
              ref={saveSectionRef}
              aria-label="Save and share audit report"
            >
              <SaveReportPanel
                key={JSON.stringify(lines)}
                lines={lines}
                report={report}
              />
            </section>
            <LiveSpotCheckPanel />
          </>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#CBD5E1] bg-white px-4 py-2.5 text-xs">
              <span className="text-[#475569]">
                <strong className="font-mono uppercase text-[#0F172A]">
                  Sample Preview:
                </strong>{" "}
                Showing an example SaaS audit. Enter your setup on the left or{" "}
                <button
                  type="button"
                  onClick={() => handleCalculateAudit()}
                  className="cursor-pointer font-medium text-[#065F46] underline underline-offset-2"
                >
                  audit these defaults now
                </button>
                .
              </span>
              <button
                type="button"
                onClick={() => setActiveTab("manual")}
                className="cursor-pointer font-mono text-[11px] font-medium text-[#0F172A] hover:underline"
              >
                Edit inputs →
              </button>
            </div>
            <ResultsLedger report={samplePreviewReport} />
            <LiveSpotCheckPanel />
          </div>
        )}
      </div>
    </div>
  );
}
