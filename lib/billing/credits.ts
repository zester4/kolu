import "server-only";

import { and, eq, gte, inArray, sql } from "drizzle-orm";
import {
  CREDIT_COST_USD,
  creditCostFor,
  modelAllowedOnPlan,
  PLAN_CREDITS,
  periodStartFor,
  resetDateFor,
} from "@/lib/billing/credit-rules";
import type { PlanId } from "@/lib/billing/plans";
import { entitledPlan } from "@/lib/billing/subscription-events";
import { getSubscription } from "@/lib/billing/subscriptions";
import { db } from "@/lib/db/queries";
import { usageEvent } from "@/lib/db/schema";

// Spending is kept in the usage events, one row per charge. A row is written only
// after the work succeeded, so a failed chat step or mission cycle is never charged.
export const CREDIT_KINDS = ["credit_chat", "credit_mission"] as const;
export type CreditKind = (typeof CREDIT_KINDS)[number];

export type CreditStatus = {
  left: number;
  plan: PlanId | null;
  resetsAt: Date;
  total: number;
  used: number;
};

async function creditsUsedSince(userId: string, since: Date): Promise<number> {
  const [row] = await db
    .select({
      total: sql<number>`coalesce(sum(${usageEvent.quantity}), 0)`,
    })
    .from(usageEvent)
    .where(
      and(
        eq(usageEvent.userId, userId),
        inArray(usageEvent.kind, [...CREDIT_KINDS]),
        gte(usageEvent.createdAt, since)
      )
    );
  return Number(row?.total ?? 0);
}

export async function creditStatus(
  userId: string,
  now = new Date()
): Promise<CreditStatus> {
  const subscription = await getSubscription(userId);
  const plan = entitledPlan(subscription.plan, subscription.status);
  const periodEnd = subscription.periodEndsAt ?? null;
  const used = await creditsUsedSince(userId, periodStartFor(periodEnd, now));
  const total = plan ? PLAN_CREDITS[plan] : 0;
  return {
    left: Math.max(0, total - used),
    plan,
    resetsAt: resetDateFor(periodEnd, now),
    total,
    used,
  };
}

export type ChatCreditGate =
  | { ok: true }
  | { code: "plan:chat" | "model:chat" | "credits:chat"; ok: false };

// Checked before a chat turn starts. The durable path also checks each model step.
export async function checkChatCredits(input: {
  modelId: string;
  userId: string;
}): Promise<ChatCreditGate> {
  const status = await creditStatus(input.userId);
  if (!status.plan) {
    return { code: "plan:chat", ok: false };
  }
  const cost = creditCostFor(input.modelId);
  if (cost === null || !modelAllowedOnPlan(input.modelId, status.plan)) {
    return { code: "model:chat", ok: false };
  }
  if (status.left < cost) {
    return { code: "credits:chat", ok: false };
  }
  return { ok: true };
}

export async function spendCredits(input: {
  credits: number;
  kind: CreditKind;
  userId: string;
}): Promise<void> {
  if (!(Number.isFinite(input.credits) && input.credits > 0)) {
    return;
  }
  await db.insert(usageEvent).values({
    costUsd: input.credits * CREDIT_COST_USD,
    kind: input.kind,
    quantity: input.credits,
    userId: input.userId,
  });
}
