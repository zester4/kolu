import type { PlanId } from "@/lib/billing/plans";

// Chat credits. Each model belongs to a tier, and a message or model step costs the
// tier's credits. A mission cycle costs a flat amount. Models not listed here are
// not on any plan (default deny).

export const PLAN_CREDITS: Record<PlanId, number> = {
  business: 5000,
  growth: 2000,
  starter: 800,
};

export const MISSION_CYCLE_CREDITS = 12;

// Used to record an estimated cost next to each credit spent. Matches the worst-case
// cheap-model message in lib/usage/rates.ts reasoning (about $0.025).
export const CREDIT_COST_USD = 0.025;

type Tier = "cheap" | "mid" | "premium";

const TIER_CREDITS: Record<Tier, number> = { cheap: 1, mid: 7, premium: 14 };

const MODEL_TIER: Record<string, Tier> = {
  "anthropic/claude-haiku-5.5": "cheap",
  "anthropic/claude-opus-5.5": "premium",
  "anthropic/claude-sonnet-5.5": "mid",
  "deepseek/deepseek-v4.1-flash-1017": "cheap",
  "google/gemini-4-argon": "premium",
  "google/gemini-4-carbon": "premium",
  "moonshotai/kimi-k3.1-pro": "mid",
  "nvidia/nemotron-3.5-lightning-free": "cheap",
  "openai/gpt-6-luna": "cheap",
  "openai/gpt-6.2-sol": "mid",
  "spacexai/grok-4.7": "mid",
};

const PLAN_TIERS: Record<PlanId, Tier[]> = {
  business: ["cheap", "mid", "premium"],
  growth: ["cheap", "mid", "premium"],
  starter: ["cheap"],
};

export function creditCostFor(modelId: string): number | null {
  const tier = MODEL_TIER[modelId];
  return tier ? TIER_CREDITS[tier] : null;
}

export function modelAllowedOnPlan(modelId: string, plan: PlanId): boolean {
  const tier = MODEL_TIER[modelId];
  return tier !== undefined && PLAN_TIERS[plan].includes(tier);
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
