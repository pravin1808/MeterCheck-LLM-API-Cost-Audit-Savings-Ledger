import { MODEL_CATALOG, getModelById } from "./catalog";
import type {
  CostReport,
  LeverBreakdown,
  ModelAlternative,
  ModelPricing,
  QualityRequirement,
  QualityTier,
  SavingsTierClassification,
  TaskType,
  WorkloadLineAnalysis,
  WorkloadLineInput,
} from "./types";

const METERLINE_COMMITTED_DISCOUNT = 0.2;
const CACHE_HIT_RATE_ASSUMPTION = 0.9;
const CACHE_REFRESH_RATE_ASSUMPTION = 0.1;

const ROUTING_SPLIT_CONFIG: Record<
  TaskType,
  { split: number; reason: string }
> = {
  classification_extraction: {
    split: 0.45,
    reason:
      "45% of classification/extraction payloads are unambiguous single-label items safe for a small model.",
  },
  chat: {
    split: 0.35,
    reason:
      "35% of chat turns are greetings, acknowledgements, and straightforward FAQ lookups.",
  },
  rag_qa: {
    split: 0.3,
    reason:
      "30% of RAG queries are single-passage factual lookups that do not require frontier reasoning.",
  },
  summarisation: {
    split: 0.25,
    reason:
      "25% of summarisation jobs are short single-document recaps easily handled by an economy model.",
  },
  code_generation: {
    split: 0.2,
    reason:
      "20% of code turns are docstrings, boilerplate, or simple edits that do not need top reasoning tiers.",
  },
  agentic_multi_step: {
    split: 0.15,
    reason:
      "15% of agent steps are formatting or guardrail checks; core planning stays on the primary model.",
  },
};

const ELIGIBLE_TIERS: Record<QualityRequirement, QualityTier[]> = {
  must_stay_frontier: ["frontier"],
  good_enough: ["frontier", "strong"],
  cheapest_that_works: ["frontier", "strong", "economy"],
};

export class UnknownModelError extends Error {
  constructor(modelId: string) {
    super(`Unknown model ID in workload line: "${modelId}"`);
    this.name = "UnknownModelError";
  }
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function roundCents(value: number): number {
  return Math.round(value * 100) / 100;
}

function computeStandardMonthlyCost(
  model: ModelPricing,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number,
): number {
  const safeReqs = Math.max(0, requestsPerMonth);
  const inputM = (safeReqs * Math.max(0, avgInputTokens)) / 1_000_000;
  const outputM = (safeReqs * Math.max(0, avgOutputTokens)) / 1_000_000;
  return inputM * model.inputPer1M + outputM * model.outputPer1M;
}

/**
 * Computes post-cache and post-batch cost for a specific model in strict sequence
 * so batch discounts never stack over unreduced list prices when caching already applied.
 */
function computePostCacheAndBatchCost(
  model: ModelPricing,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number,
  repeatedPrefixShare: number,
  batchEligibleShare: number,
): {
  standardCost: number;
  postCacheCost: number;
  postBatchCost: number;
} {
  const safeReqs = Math.max(0, requestsPerMonth);
  const safeInput = Math.max(0, avgInputTokens);
  const safeOutput = Math.max(0, avgOutputTokens);
  const prefixShare = clamp01(repeatedPrefixShare);
  const batchShare = clamp01(batchEligibleShare);

  const standardCost = computeStandardMonthlyCost(
    model,
    safeReqs,
    safeInput,
    safeOutput,
  );

  const inputM = (safeReqs * safeInput) / 1_000_000;
  const outputM = (safeReqs * safeOutput) / 1_000_000;
  const prefixTokensPerReq = safeInput * prefixShare;

  let postCacheCost = standardCost;
  if (
    prefixShare > 0 &&
    model.cachedReadPer1M !== null &&
    prefixTokensPerReq >= model.minCachePrefixTokens
  ) {
    const writeRate = model.cacheWritePer1M ?? model.inputPer1M;
    const effectivePrefixRate =
      CACHE_HIT_RATE_ASSUMPTION * model.cachedReadPer1M +
      CACHE_REFRESH_RATE_ASSUMPTION * writeRate;

    if (effectivePrefixRate < model.inputPer1M) {
      const uncachedInputM = inputM * (1 - prefixShare);
      const cachedPrefixM = inputM * prefixShare;
      postCacheCost =
        uncachedInputM * model.inputPer1M +
        cachedPrefixM * effectivePrefixRate +
        outputM * model.outputPer1M;
    }
  }

  let postBatchCost = postCacheCost;
  if (batchShare > 0 && model.batchDiscount > 0) {
    if (model.batchStacksWithCache) {
      const batchSavings = postCacheCost * batchShare * model.batchDiscount;
      postBatchCost = Math.max(0, postCacheCost - batchSavings);
    } else {
      const syncSliceCost = postCacheCost * batchShare;
      const uncachedBatchSliceCost =
        standardCost * batchShare * (1 - model.batchDiscount);
      if (uncachedBatchSliceCost < syncSliceCost) {
        postBatchCost = postCacheCost - (syncSliceCost - uncachedBatchSliceCost);
      }
    }
  }

  return {
    standardCost,
    postCacheCost,
    postBatchCost,
  };
}

function getEligibleModels(
  taskType: TaskType,
  qualityRequirement: QualityRequirement,
): ModelPricing[] {
  const allowed = new Set(ELIGIBLE_TIERS[qualityRequirement]);
  return MODEL_CATALOG.filter((m) => allowed.has(m.qualityByTask[taskType]));
}

function buildTradeOffNote(
  candidate: ModelPricing,
  currentModel: ModelPricing,
  taskType: TaskType,
): string {
  const tier = candidate.qualityByTask[taskType];
  if (candidate.id === currentModel.id) {
    return `Current model (${tier} tier for this task); baseline benchmark.`;
  }
  if (tier === "frontier") {
    return `${candidate.providerLabel} frontier tier; keeps top quality ceiling while adjusting token pricing.`;
  }
  if (tier === "strong") {
    return `Strong mid-tier quality; trades minor edge-case margin on hardest prompts for much lower token cost.`;
  }
  return `Economy tier optimized for speed and cost; avoid routing ambiguous multi-step reasoning here.`;
}

function buildLineReason(
  currentModel: ModelPricing,
  recommendedModel: ModelPricing,
  levers: LeverBreakdown,
  routingTargetModel: ModelPricing | null,
  routingAssumedSplit: number,
): string {
  const selfServeSavings =
    levers.downgrade + levers.caching + levers.batch + levers.routing;
  if (selfServeSavings < 1) {
    return `${currentModel.name} is already cost-efficient for your quality target; Meterline's 20% committed discount is the main remaining lever.`;
  }

  const parts: string[] = [];
  if (levers.downgrade > 0 && recommendedModel.id !== currentModel.id) {
    parts.push(`switching from ${currentModel.name} to ${recommendedModel.name}`);
  } else {
    parts.push(`keeping ${recommendedModel.name}`);
  }

  if (levers.caching > 0) parts.push("enabling prompt caching on repeated context");
  if (levers.batch > 0) parts.push("moving 24h-tolerant traffic to batch pricing");
  if (levers.routing > 0 && routingTargetModel) {
    parts.push(
      `routing ${Math.round(routingAssumedSplit * 100)}% of simple calls to ${routingTargetModel.name}`,
    );
  }

  const joined =
    parts.length === 1
      ? parts[0]
      : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
  return `Savings come from ${joined} without double-counting across levers.`;
}

export function analyzeWorkloadLine(
  line: WorkloadLineInput,
): WorkloadLineAnalysis {
  const currentModel = getModelById(line.currentModelId);
  if (!currentModel) {
    throw new UnknownModelError(line.currentModelId);
  }

  const requests = Math.max(0, line.requestsPerMonth);
  const avgInput = Math.max(0, line.avgInputTokens);
  const avgOutput = Math.max(0, line.avgOutputTokens);
  const prefixShare = clamp01(line.repeatedPrefixShare);
  const batchShare = clamp01(line.batchEligibleShare);

  const currentStandardCost = computeStandardMonthlyCost(
    currentModel,
    requests,
    avgInput,
    avgOutput,
  );

  // Lever 1: Model downgrade (strictly evaluated first so downstream levers
  // never claim savings against a discarded model's higher rates).
  const eligibleModels = getEligibleModels(
    line.taskType,
    line.qualityRequirement,
  );

  const rankedByStandard = [...eligibleModels].sort((a, b) => {
    const costA = computeStandardMonthlyCost(a, requests, avgInput, avgOutput);
    const costB = computeStandardMonthlyCost(b, requests, avgInput, avgOutput);
    return costA - costB;
  });

  const cheapestEligible = rankedByStandard[0];
  let recommendedModel = currentModel;
  let postDowngradeCost = currentStandardCost;
  let downgradeSavings = 0;
  let qualityNote: string | null = null;

  if (currentModel.qualityByTask[line.taskType] === "unsuitable") {
    qualityNote = `${currentModel.name} is rated unsuitable for ${line.taskType.replace("_", " ")}; no downgrade savings invented.`;
  }

  if (cheapestEligible) {
    const candidateStandardCost = computeStandardMonthlyCost(
      cheapestEligible,
      requests,
      avgInput,
      avgOutput,
    );
    if (
      cheapestEligible.id !== currentModel.id &&
      candidateStandardCost < currentStandardCost
    ) {
      recommendedModel = cheapestEligible;
      postDowngradeCost = candidateStandardCost;
      downgradeSavings = currentStandardCost - candidateStandardCost;
    }
  }

  // Levers 2 & 3: Caching then Batch, computed exclusively on recommendedModel.
  const { postCacheCost, postBatchCost } = computePostCacheAndBatchCost(
    recommendedModel,
    requests,
    avgInput,
    avgOutput,
    prefixShare,
    batchShare,
  );

  const cachingSavings = Math.max(0, postDowngradeCost - postCacheCost);
  const batchSavings = Math.max(0, postCacheCost - postBatchCost);

  // Lever 4: Complexity routing (split easy share to cheapest non-unsuitable model).
  const splitRule = ROUTING_SPLIT_CONFIG[line.taskType];
  let routingTargetModel: ModelPricing | null = null;
  let routingAssumedSplit = 0;
  let routingSavings = 0;

  if (recommendedModel.qualityByTask[line.taskType] !== "economy") {
    const safeSmallModels = getEligibleModels(
      line.taskType,
      "cheapest_that_works",
    ).sort((a, b) => {
      const effA = computePostCacheAndBatchCost(
        a,
        requests,
        avgInput,
        avgOutput,
        prefixShare,
        batchShare,
      ).postBatchCost;
      const effB = computePostCacheAndBatchCost(
        b,
        requests,
        avgInput,
        avgOutput,
        prefixShare,
        batchShare,
      ).postBatchCost;
      return effA - effB;
    });

    const candidateSmall = safeSmallModels[0];
    if (candidateSmall && candidateSmall.id !== recommendedModel.id) {
      const candidateSmallEffective = computePostCacheAndBatchCost(
        candidateSmall,
        requests,
        avgInput,
        avgOutput,
        prefixShare,
        batchShare,
      ).postBatchCost;

      if (candidateSmallEffective < postBatchCost) {
        routingTargetModel = candidateSmall;
        routingAssumedSplit = splitRule.split;
        routingSavings =
          (postBatchCost - candidateSmallEffective) * routingAssumedSplit;
      }
    }
  }

  const postRoutingCost = Math.max(0, postBatchCost - routingSavings);

  // Lever 5: Meterline flat 20% committed capacity discount on remaining optimized spend.
  const meterlineSavings = postRoutingCost * METERLINE_COMMITTED_DISCOUNT;
  const optimizedWithMeterlineCost = postRoutingCost - meterlineSavings;

  const levers: LeverBreakdown = {
    downgrade: roundCents(downgradeSavings),
    caching: roundCents(cachingSavings),
    batch: roundCents(batchSavings),
    routing: roundCents(routingSavings),
    meterline: roundCents(meterlineSavings),
  };

  // Top 3 qualifying alternatives ranked by effective monthly spend.
  const topAlternatives: ModelAlternative[] = [...eligibleModels]
    .map((candidate) => {
      const metrics = computePostCacheAndBatchCost(
        candidate,
        requests,
        avgInput,
        avgOutput,
        prefixShare,
        batchShare,
      );
      return {
        modelId: candidate.id,
        name: candidate.name,
        provider: candidate.provider,
        providerLabel: candidate.providerLabel,
        qualityTier: candidate.qualityByTask[line.taskType],
        monthlyStandardCost: roundCents(metrics.standardCost),
        monthlyEffectiveCost: roundCents(metrics.postBatchCost),
        tradeOff: buildTradeOffNote(candidate, currentModel, line.taskType),
      };
    })
    .sort((a, b) => a.monthlyEffectiveCost - b.monthlyEffectiveCost)
    .slice(0, 3);

  const reason = buildLineReason(
    currentModel,
    recommendedModel,
    levers,
    routingTargetModel,
    routingAssumedSplit,
  );

  return {
    lineId: line.id,
    label: line.label,
    taskType: line.taskType,
    qualityRequirement: line.qualityRequirement,
    currentModel,
    recommendedModel,
    routingTargetModel,
    routingAssumedSplit,
    routingSplitReason: splitRule.reason,
    currentMonthlyCost: currentStandardCost,
    optimizedSelfServeCost: postRoutingCost,
    optimizedWithMeterlineCost,
    selfServeMonthlySavings: currentStandardCost - postRoutingCost,
    totalMonthlySavings: currentStandardCost - optimizedWithMeterlineCost,
    levers: {
      downgrade: downgradeSavings,
      caching: cachingSavings,
      batch: batchSavings,
      routing: routingSavings,
      meterline: meterlineSavings,
    },
    reason,
    qualityNote,
    topAlternatives,
  };
}

export function classifySavingsTier(
  monthlySavings: number,
): SavingsTierClassification {
  if (monthlySavings > 1000) return "high_savings";
  if (monthlySavings < 50) return "already_efficient";
  return "moderate_savings";
}

export function calculateCostReport(
  workloadLines: WorkloadLineInput[],
): CostReport {
  const analyses = workloadLines.map(analyzeWorkloadLine);

  const rawTotals = analyses.reduce(
    (acc, line) => {
      acc.currentMonthlySpend += line.currentMonthlyCost;
      acc.optimizedSelfServeSpend += line.optimizedSelfServeCost;
      acc.optimizedMonthlySpend += line.optimizedWithMeterlineCost;
      acc.levers.downgrade += line.levers.downgrade;
      acc.levers.caching += line.levers.caching;
      acc.levers.batch += line.levers.batch;
      acc.levers.routing += line.levers.routing;
      acc.levers.meterline += line.levers.meterline;
      return acc;
    },
    {
      currentMonthlySpend: 0,
      optimizedSelfServeSpend: 0,
      optimizedMonthlySpend: 0,
      levers: {
        downgrade: 0,
        caching: 0,
        batch: 0,
        routing: 0,
        meterline: 0,
      },
    },
  );

  const currentMonthlySpend = roundCents(rawTotals.currentMonthlySpend);
  const optimizedSelfServeSpend = roundCents(rawTotals.optimizedSelfServeSpend);
  const optimizedMonthlySpend = roundCents(rawTotals.optimizedMonthlySpend);
  const selfServeMonthlySavings = roundCents(
    rawTotals.currentMonthlySpend - rawTotals.optimizedSelfServeSpend,
  );
  const monthlySavings = roundCents(
    rawTotals.currentMonthlySpend - rawTotals.optimizedMonthlySpend,
  );
  const annualSavings = roundCents(monthlySavings * 12);

  return {
    lines: analyses.map((line) => ({
      ...line,
      currentMonthlyCost: roundCents(line.currentMonthlyCost),
      optimizedSelfServeCost: roundCents(line.optimizedSelfServeCost),
      optimizedWithMeterlineCost: roundCents(line.optimizedWithMeterlineCost),
      selfServeMonthlySavings: roundCents(line.selfServeMonthlySavings),
      totalMonthlySavings: roundCents(line.totalMonthlySavings),
      levers: {
        downgrade: roundCents(line.levers.downgrade),
        caching: roundCents(line.levers.caching),
        batch: roundCents(line.levers.batch),
        routing: roundCents(line.levers.routing),
        meterline: roundCents(line.levers.meterline),
      },
    })),
    totals: {
      currentMonthlySpend,
      optimizedSelfServeSpend,
      optimizedMonthlySpend,
      selfServeMonthlySavings,
      monthlySavings,
      annualSavings,
      levers: {
        downgrade: roundCents(rawTotals.levers.downgrade),
        caching: roundCents(rawTotals.levers.caching),
        batch: roundCents(rawTotals.levers.batch),
        routing: roundCents(rawTotals.levers.routing),
        meterline: roundCents(rawTotals.levers.meterline),
      },
    },
    tierClassification: classifySavingsTier(monthlySavings),
    leverOrderExplanation: [
      "1. Model Downgrade: Select the cheapest model meeting your task quality tier first, so later discounts never apply to a retired model.",
      "2. Prompt Caching: Apply real provider cache-read/write rates (90% hit / 10% refresh assumption) to repeated prefixes above the provider minimum.",
      "3. Batch Pricing: Apply 24h async discounts only to the remaining post-cache cost of batch-eligible traffic.",
      "4. Complexity Routing: Route the stated easy-request share to the cheapest safe model, saving only the net delta after caching and batching.",
      "5. Meterline Committed Capacity: Apply Meterline's flat 20% discount strictly on the final self-serve optimized spend.",
    ],
    meterlineDiscountAssumption:
      "Assumes a flat 20% committed-use discount off published list rates applied after self-serve optimizations.",
  };
}
