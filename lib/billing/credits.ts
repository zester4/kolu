import "server-only";

import { and, eq, sql } from "drizzle-orm";
import {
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
import { chatCreditPeriod } from "@/lib/db/schema";

// Credits are kept in one counter row per user per billing period. Charges add to the
// counter in place, so the table does not grow with each step.

export type CreditStatus = {
  left: number;
  plan: PlanId | null;
  resetsAt: Date;
  total: number;
  used: number;
};

async function periodFor(userId: string, now: Date) {
  const subscription = await getSubscription(userId);
  const plan = entitledPlan(subscription.plan, subscription.status);
  const periodEnd = subscription.periodEndsAt ?? null;
  return {
    periodStart: periodStartFor(periodEnd, now),
    plan,
    resetsAt: resetDateFor(periodEnd, now),
  };
}

async function usedInPeriod(
  userId: string,
  periodStart: Date
): Promise<number> {
  const [row] = await db
    .select({ used: chatCreditPeriod.used })
    .from(chatCreditPeriod)
    .where(
      and(
        eq(chatCreditPeriod.userId, userId),
        eq(chatCreditPeriod.periodStart, periodStart)
      )
    )
    .limit(1);
  return row?.used ?? 0;
}

export async function creditStatus(
  userId: string,
  now = new Date()
): Promise<CreditStatus> {
  const { periodStart, plan, resetsAt } = await periodFor(userId, now);
  const used = await usedInPeriod(userId, periodStart);
  const total = plan ? PLAN_CREDITS[plan] : 0;
  return {
    left: Math.max(0, total - used),
    plan,
    resetsAt,
    total,
    used,
  };
}

export type ChatCreditGate =
  | { ok: true }
  | { code: "plan:chat" | "model:chat" | "credits:chat"; ok: false };

// Checked before a chat turn starts, and before each model step of a durable turn.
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

// Adds credits to this period's counter. One upsert per charge: the row is created
// on the first charge of a period and updated in place after that.
export async function spendCredits(input: {
  credits: number;
  userId: string;
}): Promise<void> {
  if (!(Number.isFinite(input.credits) && input.credits > 0)) {
    return;
  }
  const { periodStart } = await periodFor(input.userId, new Date());
  await db
    .insert(chatCreditPeriod)
    .values({
      periodStart,
      used: input.credits,
      userId: input.userId,
    })
    .onConflictDoUpdate({
      set: { used: sql`${chatCreditPeriod.used} + ${input.credits}` },
      target: [chatCreditPeriod.userId, chatCreditPeriod.periodStart],
    });
}
