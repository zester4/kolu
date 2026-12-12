import { chatModels, type ModelTier } from "@/lib/ai/models";
import type { PlanId } from "@/lib/billing/plans";

// Chat credits. Each model's tier comes from its entry in lib/ai/models.ts, so adding a
// model means adding one line there. See docs/billing/chat-credits.md.
// A model with no tier is not on any plan (default deny).

export const PLAN_CREDITS: Record<PlanId, number> = {
  business: 5000,
  growth: 2000,
  starter: 800,
};

export const MISSION_CYCLE_CREDITS = 12;

// Estimated cost of one credit, recorded next to each charge. Matches the worst-case
// cheap-model message in lib/usage/rates.ts reasoning (about $0.025).
export const CREDIT_COST_USD = 0.025;

// Credits per message or model step, by tier. The multiplier shown in the model
// selector is this number.
export const TIER_CREDITS: Record<ModelTier, number> = {
  cheap: 1,
  frontier: 27,
  mid: 7,
  premium: 14,
};

// Which tiers each plan can use.
export const PLAN_TIERS: Record<PlanId, ModelTier[]> = {
  business: ["cheap", "mid", "premium", "frontier"],
  growth: ["cheap", "mid", "premium"],
  starter: ["cheap"],
};

const TIER_OF: Record<string, ModelTier> = Object.fromEntries(
  chatModels.flatMap((model) => (model.tier ? [[model.id, model.tier]] : []))
);

export function tierOf(modelId: string): ModelTier | null {
  return TIER_OF[modelId] ?? null;
}

export function creditCostFor(modelId: string): number | null {
  const tier = tierOf(modelId);
  return tier ? TIER_CREDITS[tier] : null;
}

// The label shown next to a model in the selector, e.g. "7×". Cheap models have none.
export function creditMultiplierLabel(modelId: string): string | null {
  const credits = creditCostFor(modelId);
  return credits && credits > 1 ? `${credits}×` : null;
}

export function modelAllowedOnPlan(modelId: string, plan: PlanId): boolean {
  const tier = tierOf(modelId);
  return tier !== null && PLAN_TIERS[plan].includes(tier);
}

// Credits reset on the subscription's renewal. Each period runs from one renewal to
// the next, so the start is one month before the period end. Without a renewal date,
// the period is the calendar month.
export function periodStartFor(periodEnd: Date | null, now: Date): Date {
  if (periodEnd) {
    const start = new Date(periodEnd);
    start.setUTCMonth(start.getUTCMonth() - 1);
    return start;
  }
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

export function resetDateFor(periodEnd: Date | null, now: Date): Date {
  if (periodEnd) {
    return periodEnd;
  }
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
}
