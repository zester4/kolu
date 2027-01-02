import "server-only";

import { and, eq, gte, isNull, or } from "drizzle-orm";
import { approvalDestinations } from "@/lib/approvals/destinations";
import { parseApprovalOrigin } from "@/lib/approvals/origin";
import { db } from "@/lib/db/queries";
import { type MissionApproval, missionApproval } from "@/lib/db/schema";
import { approvalRecipient } from "@/lib/missions/final-notice";
import { getApproval } from "@/lib/missions/store";

// Approved rows older than this are left alone. A week is long enough to
// recover a stuck send and short enough that a forgotten approval is not
// carried out after the owner has moved on.
export const HEAL_APPROVED_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export type HealApprovedResult = {
  healed: number;
  skipped: number;
};

function decidedAt(row: MissionApproval): Date {
  return row.decidedAt ?? row.createdAt;
}

export function healRecipient(payload: unknown): string | null {
  const direct = approvalRecipient(payload);
  if (direct) {
    return direct;
  }
  if (!payload || typeof payload !== "object") {
    return null;
  }
  const { input } = payload as { input?: unknown };
  if (!input || typeof input !== "object") {
    return null;
  }
  const { tools } = input as { tools?: unknown };
  if (!Array.isArray(tools)) {
    return null;
  }
  for (const tool of tools) {
    if (!tool || typeof tool !== "object") {
      continue;
    }
    const { arguments: args } = tool as { arguments?: unknown };
    if (!args || typeof args !== "object") {
      continue;
    }
    const { recipient_email: email } = args as { recipient_email?: unknown };
    if (typeof email === "string" && email.trim()) {
      return email.trim();
    }
  }
  return null;
}

export function healNotice(payload: unknown): string {
  const recipient = healRecipient(payload);
  return recipient
    ? `Approved earlier and now sent to ${recipient}.`
    : "Approved earlier and now carried out.";
}

export function listStuckApprovedApprovals(
  now = new Date()
): Promise<MissionApproval[]> {
  const cutoff = new Date(now.getTime() - HEAL_APPROVED_MAX_AGE_MS);
  return db
    .select()
    .from(missionApproval)
    .where(
      and(
        eq(missionApproval.status, "approved"),
        or(
          gte(missionApproval.decidedAt, cutoff),
          and(
            isNull(missionApproval.decidedAt),
            gte(missionApproval.createdAt, cutoff)
          )
        )
      )
    );
}

async function notifyHealed(approval: MissionApproval): Promise<void> {
  const text = healNotice(approval.payload);
  const origin = parseApprovalOrigin(approval.origin);
  const { getPreferredChannelForUser, postChannelUpdate } = await import(
    "@/lib/channels/bot"
  );
  const preferred = await getPreferredChannelForUser(approval.userId);
  const destinations = approvalDestinations({
    origin,
    preferred: preferred?.threadId
      ? { provider: preferred.provider, threadId: preferred.threadId }
      : null,
  });
  const posted = await Promise.all(
    destinations.map(async (destination) => {
      if (destination.kind !== "channel" || !destination.threadId) {
        return false;
      }
      try {
        await postChannelUpdate({
          text,
          threadId: destination.threadId,
        });
        return true;
      } catch {
        return false;
      }
    })
  );
  if (!posted.some(Boolean)) {
    const { notifyOwnerNow } = await import("@/lib/owner/notify");
    await notifyOwnerNow({
      dedupeKey: `approval-heal:${approval.id}`,
      text,
      userId: approval.userId,
    }).catch(() => undefined);
  }
}

async function executeStuck(row: MissionApproval): Promise<boolean> {
  if (row.missionId) {
    const { resumeMissionAfterApproval } = await import(
      "@/lib/missions/approval-resume"
    );
    await resumeMissionAfterApproval({
      approvalId: row.id,
      decision: "approved",
    });
  } else {
    const { executeStandaloneApproval } = await import(
      "@/lib/missions/standalone-execute"
    );
    const outcome = await executeStandaloneApproval(row.id);
    if (outcome.status === "noop") {
      const { carryOutApprovedFollowup } = await import(
        "@/lib/missions/service"
      );
      await carryOutApprovedFollowup(row);
    }
  }
  const current = await getApproval(row.id);
  return current?.status === "sent" || current?.status === "failed";
}

async function healOne(
  row: MissionApproval,
  now: Date
): Promise<"healed" | "skipped"> {
  if (decidedAt(row).getTime() < now.getTime() - HEAL_APPROVED_MAX_AGE_MS) {
    return "skipped";
  }
  const ran = await executeStuck(row);
  const current = await getApproval(row.id);
  if (ran && current?.status === "sent") {
    await notifyHealed(current).catch(() => undefined);
    return "healed";
  }
  if (current?.status === "approved") {
    return "skipped";
  }
  return "healed";
}

// Finds approvals that were marked approved but never executed, and runs each
// once. The executors claim the row, so a parallel sweep cannot send twice.
export async function healApprovedApprovals(
  now = new Date()
): Promise<HealApprovedResult> {
  const rows = await listStuckApprovedApprovals(now);
  const outcomes = await Promise.all(rows.map((row) => healOne(row, now)));
  return {
    healed: outcomes.filter((item) => item === "healed").length,
    skipped: outcomes.filter((item) => item === "skipped").length,
  };
}
