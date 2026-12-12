export type ProviderId =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "fireworks";

export type ModelSizeTier = "flagship" | "mid" | "small";

export type TaskType =
  | "chat"
  | "classification_extraction"
  | "summarisation"
  | "code_generation"
  | "rag_qa"
  | "agentic_multi_step";

export type QualityRequirement =
  | "must_stay_frontier"
  | "good_enough"
  | "cheapest_that_works";

export type QualityTier = "frontier" | "strong" | "economy" | "unsuitable";

export interface ModelPricing {
  id: string;
  provider: ProviderId;
  providerLabel: string;
  name: string;
  sizeTier: ModelSizeTier;
  contextWindow: number;
  sourceUrl: string;
  inputPer1M: number;
  outputPer1M: number;
  cachedReadPer1M: number | null;
  cacheWritePer1M: number | null;
  minCachePrefixTokens: number;
  batchDiscount: number;
  batchStacksWithCache: boolean;
  qualityByTask: Record<TaskType, QualityTier>;
  tierSummary: string;
}

export interface WorkloadLineInput {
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
}

export interface LeverBreakdown {
  downgrade: number;
  caching: number;
  batch: number;
  routing: number;
  meterline: number;
}

export interface ModelAlternative {
  modelId: string;
  name: string;
  provider: ProviderId;
  providerLabel: string;
  qualityTier: QualityTier;
  monthlyStandardCost: number;
  monthlyEffectiveCost: number;
  tradeOff: string;
}

export interface WorkloadLineAnalysis {
  lineId: string;
  label: string;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  currentModel: ModelPricing;
  recommendedModel: ModelPricing;
  routingTargetModel: ModelPricing | null;
  routingAssumedSplit: number;
  routingSplitReason: string;
  currentMonthlyCost: number;
  optimizedSelfServeCost: number;
  optimizedWithMeterlineCost: number;
  selfServeMonthlySavings: number;
  totalMonthlySavings: number;
  levers: LeverBreakdown;
  reason: string;
  qualityNote: string | null;
  topAlternatives: ModelAlternative[];
}

export type SavingsTierClassification =
  | "high_savings"
  | "moderate_savings"
  | "already_efficient";

export interface CostReport {
  lines: WorkloadLineAnalysis[];
  totals: {
    currentMonthlySpend: number;
    optimizedSelfServeSpend: number;
    optimizedMonthlySpend: number;
    selfServeMonthlySavings: number;
    monthlySavings: number;
    annualSavings: number;
    levers: LeverBreakdown;
  };
  tierClassification: SavingsTierClassification;
  leverOrderExplanation: string[];
  meterlineDiscountAssumption: string;
}
