import { MODEL_BY_ID, type QualityRequirement, type TaskType } from "@/lib/cost-engine";
import type { InferredFieldName } from "@/lib/intake/schema";

export interface ImportedWorkloadLine {
  id: string;
  label: string;
  currentModelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  repeatedPrefixShare: number;
  batchEligibleShare: number;
  inferredFields: InferredFieldName[];
}

export type CsvImportResult =
  | {
      ok: true;
      sourceFormat: "openai" | "anthropic" | "generic";
      distinctDays: number;
      scaledToMonthly: boolean;
      lines: ImportedWorkloadLine[];
    }
  | { ok: false; message: string };

export const SAMPLE_OPENAI_CSV = `date,model,n_requests,n_context_tokens_total,n_cached_tokens_total,n_generated_tokens_total
2026-12-01,gpt-6.3-astra,1400,2800000,900000,490000
2026-12-02,gpt-6.3-astra,1350,2700000,850000,472500
2026-12-03,gpt-6.3-astra,1450,2900000,950000,507500
2026-12-01,gpt-6.2-sol,6800,8160000,0,544000
2026-12-02,gpt-6.2-sol,6600,7920000,0,528000
2026-12-03,gpt-6.2-sol,6700,8040000,0,536000`;

export const SAMPLE_ANTHROPIC_CSV = `usage_date,model_name,requests,input_tokens,cache_read_input_tokens,output_tokens
2026-12-01,claude-opus-5-5,2200,4400000,6600000,880000
2026-12-02,claude-opus-5-5,2100,4200000,6300000,840000
2026-12-03,claude-sonnet-5-5,5200,5200000,1560000,1040000`;

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  const clean = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
  if (!clean) return [];

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"' && clean[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\n") {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) {
    rows.push(row);
  }
  return rows;
}

function mapExportedModelToCatalogId(rawModel: string): {
  modelId: string;
  mappedFromLegacy: boolean;
} {
  const slug = rawModel.toLowerCase().trim();
  if (MODEL_BY_ID[slug]) {
    return { modelId: slug, mappedFromLegacy: false };
  }

  // OpenAI legacy / versioned snapshot IDs
  if (slug.includes("gpt-6.3") || slug.includes("astra") || slug === "gpt-4" || slug.includes("gpt-4-turbo") || slug.includes("o1") || slug.includes("o3") || slug.includes("gpt-5-pro")) {
    return { modelId: "gpt-6.3-astra", mappedFromLegacy: true };
  }
  if (slug.includes("gpt-6.2") || slug.includes("sol") || slug.includes("gpt-4o") && !slug.includes("mini") || slug.includes("gpt-4.1") && !slug.includes("mini") || slug.includes("gpt-5") && !slug.includes("mini")) {
    return { modelId: "gpt-6.2-sol", mappedFromLegacy: true };
  }
  if (slug.includes("luna") || slug.includes("mini") || slug.includes("nano") || slug.includes("3.5-turbo")) {
    return { modelId: "gpt-6-luna", mappedFromLegacy: true };
  }

  // Anthropic legacy / dated snapshot IDs
  if (slug.includes("fable")) {
    return { modelId: "claude-fable-5-2", mappedFromLegacy: true };
  }
  if (slug.includes("opus")) {
    return { modelId: "claude-opus-5-5", mappedFromLegacy: true };
  }
  if (slug.includes("sonnet")) {
    return { modelId: "claude-sonnet-5-5", mappedFromLegacy: true };
  }
  if (slug.includes("haiku")) {
    return { modelId: "claude-haiku-5-5", mappedFromLegacy: true };
  }

  // Other providers if included in custom CSV
  if (slug.includes("carbon")) return { modelId: "gemini-4-carbon", mappedFromLegacy: true };
  if (slug.includes("hydrogen") || slug.includes("gemini") && slug.includes("pro")) return { modelId: "gemini-4-hydrogen", mappedFromLegacy: true };
  if (slug.includes("flash-lite") || slug.includes("gemini")) return { modelId: "gemini-3.5-flash-lite", mappedFromLegacy: true };
  if (slug.includes("deepseek") && slug.includes("pro")) return { modelId: "deepseek-v4-pro", mappedFromLegacy: true };
  if (slug.includes("deepseek")) return { modelId: "deepseek-flash", mappedFromLegacy: true };
  if (slug.includes("mistral") && slug.includes("large")) return { modelId: "mistral-large-4", mappedFromLegacy: true };
  if (slug.includes("mistral")) return { modelId: "mistral-small-4", mappedFromLegacy: true };

  return { modelId: "gpt-6.2-sol", mappedFromLegacy: true };
}

function findColumnIndex(headers: string[], candidates: string[]): number {
  for (const candidate of candidates) {
    const idx = headers.indexOf(candidate);
    if (idx !== -1) return idx;
  }
  return -1;
}

function parseNumber(value: string | undefined): number {
  if (!value) return 0;
  const cleaned = value.replace(/[$,\s]/g, "");
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export function parseUsageCsv(csvText: string): CsvImportResult {
  if (csvText.length > 500_000) {
    return {
      ok: false,
      message: "CSV file is too large (max 500 KB).",
    };
  }

  const rows = parseCsvRows(csvText);
  if (rows.length < 2) {
    return {
      ok: false,
      message: "CSV must include a header row and at least one usage row.",
    };
  }

  const headers = rows[0].map((h) => h.toLowerCase().trim());

  const modelIdx = findColumnIndex(headers, [
    "model",
    "model_name",
    "snapshot_id",
    "api_model",
  ]);
  const requestsIdx = findColumnIndex(headers, [
    "n_requests",
    "requests",
    "request_count",
    "num_requests",
  ]);
  const inputIdx = findColumnIndex(headers, [
    "n_context_tokens_total",
    "input_tokens",
    "uncached_input_tokens",
    "prompt_tokens",
    "context_tokens",
  ]);
  const cacheReadIdx = findColumnIndex(headers, [
    "n_cached_tokens_total",
    "cache_read_input_tokens",
    "cached_tokens",
    "cached_input_tokens",
  ]);
  const outputIdx = findColumnIndex(headers, [
    "n_generated_tokens_total",
    "output_tokens",
    "completion_tokens",
    "generated_tokens",
  ]);
  const dateIdx = findColumnIndex(headers, [
    "date",
    "usage_date",
    "timestamp",
    "day",
  ]);

  if (modelIdx === -1 || inputIdx === -1 || outputIdx === -1) {
    return {
      ok: false,
      message:
        "Missing required columns. Expected model, input tokens (e.g. input_tokens / n_context_tokens_total), and output tokens (e.g. output_tokens / n_generated_tokens_total).",
    };
  }

  const sourceFormat: "openai" | "anthropic" | "generic" = headers.includes(
    "n_context_tokens_total",
  )
    ? "openai"
    : headers.includes("cache_read_input_tokens") ||
        headers.includes("model_name")
      ? "anthropic"
      : "generic";

  const distinctDates = new Set<string>();
  const grouped = new Map<
    string,
    {
      rawModel: string;
      mappedFromLegacy: boolean;
      requests: number;
      uncachedOrTotalInput: number;
      cachedReadInput: number;
      outputTokens: number;
    }
  >();

  for (let i = 1; i < rows.length; i++) {
    const cells = rows[i];
    const rawModel = cells[modelIdx]?.trim();
    if (!rawModel) continue;

    if (dateIdx !== -1 && cells[dateIdx]) {
      distinctDates.add(cells[dateIdx].slice(0, 10));
    }

    const { modelId, mappedFromLegacy } = mapExportedModelToCatalogId(rawModel);
    const reqs = requestsIdx !== -1 ? parseNumber(cells[requestsIdx]) : 0;
    const rawIn = parseNumber(cells[inputIdx]);
    const cachedIn = cacheReadIdx !== -1 ? parseNumber(cells[cacheReadIdx]) : 0;
    const outTok = parseNumber(cells[outputIdx]);

    if (rawIn === 0 && cachedIn === 0 && outTok === 0) continue;

    const existing = grouped.get(modelId) ?? {
      rawModel,
      mappedFromLegacy,
      requests: 0,
      uncachedOrTotalInput: 0,
      cachedReadInput: 0,
      outputTokens: 0,
    };

    // If request count column is missing, estimate ~1 request per 1,500 tokens
    const effectiveReqs =
      reqs > 0 ? reqs : Math.max(1, Math.round((rawIn + outTok) / 1500));

    existing.requests += effectiveReqs;
    existing.uncachedOrTotalInput += rawIn;
    existing.cachedReadInput += cachedIn;
    existing.outputTokens += outTok;
    grouped.set(modelId, existing);
  }

  if (grouped.size === 0) {
    return {
      ok: false,
      message: "No valid non-zero token usage rows were found in this CSV.",
    };
  }

  const dayCount = distinctDates.size > 0 ? distinctDates.size : 1;
  const scaledToMonthly = dayCount < 28;
  const scaleFactor = scaledToMonthly ? 30 / dayCount : 1;

  const lines: ImportedWorkloadLine[] = [];
  let idx = 0;

  for (const [modelId, stats] of grouped.entries()) {
    idx++;
    const model = MODEL_BY_ID[modelId];
    const totalRequests = Math.max(1, Math.round(stats.requests));
    // OpenAI reports total context tokens including cached; Anthropic separates uncached + cache_read
    const totalInputTokens =
      sourceFormat === "anthropic"
        ? stats.uncachedOrTotalInput + stats.cachedReadInput
        : Math.max(stats.uncachedOrTotalInput, stats.cachedReadInput);

    const avgInputTokens = Math.max(
      1,
      Math.round(totalInputTokens / totalRequests),
    );
    const avgOutputTokens = Math.max(
      1,
      Math.round(stats.outputTokens / totalRequests),
    );
    const requestsPerMonth = Math.max(
      1,
      Math.round(totalRequests * scaleFactor),
    );

    const observedCacheShare =
      totalInputTokens > 0
        ? Math.min(0.95, Math.round((stats.cachedReadInput / totalInputTokens) * 20) / 20)
        : 0;

    const taskType: TaskType =
      avgOutputTokens <= 140
        ? "classification_extraction"
        : avgInputTokens >= 4000
          ? "rag_qa"
          : "chat";

    const qualityRequirement: QualityRequirement =
      model?.sizeTier === "flagship"
        ? "good_enough"
        : model?.sizeTier === "small"
          ? "cheapest_that_works"
          : "good_enough";

    const inferredFields: InferredFieldName[] = [
      "taskType",
      "qualityRequirement",
      "batchEligibleShare",
    ];
    if (stats.mappedFromLegacy) inferredFields.push("currentModelId");
    if (scaledToMonthly || requestsIdx === -1) inferredFields.push("requestsPerMonth");
    if (cacheReadIdx === -1) inferredFields.push("repeatedPrefixShare");

    lines.push({
      id: `csv-line-${Date.now()}-${idx}`,
      label: `${model?.name ?? stats.rawModel} Export`,
      currentModelId: modelId,
      requestsPerMonth,
      avgInputTokens,
      avgOutputTokens,
      taskType,
      qualityRequirement,
      repeatedPrefixShare: observedCacheShare,
      batchEligibleShare: 0,
      inferredFields,
    });
  }

  return {
    ok: true,
    sourceFormat,
    distinctDays: dayCount,
    scaledToMonthly,
    lines: lines.slice(0, 10),
  };
}
