import "server-only";

import { and, eq, sql } from "drizzle-orm";
import {
  type ApprovalDelivery,
  type ApprovalOrigin,
  parseApprovalDeliveries,
} from "@/lib/approvals/origin";
import { db } from "@/lib/db/queries";
import { missionApproval } from "@/lib/db/schema";

export async function saveApprovalDeliveries(
  approvalId: string,
  deliveries: ApprovalDelivery[]
): Promise<void> {
  await db
    .update(missionApproval)
    .set({ deliveries })
    .where(eq(missionApproval.id, approvalId));
}

export async function findApprovalByChatToolCall(input: {
  chatId: string;
  toolCallId: string;
  userId: string;
}) {
  const [row] = await db
    .select()
    .from(missionApproval)
    .where(
      and(
        eq(missionApproval.userId, input.userId),
        sql`${missionApproval.payload}->>'chatId' = ${input.chatId}`,
        sql`${missionApproval.payload}->>'toolCallId' = ${input.toolCallId}`
      )
    )
    .limit(1);
  return row;
}

export async function listApprovalsNeedingDelivery() {
  const rows = await db
    .select()
    .from(missionApproval)
    .where(eq(missionApproval.status, "pending"));
  return rows.filter((row) => {
    const deliveries = parseApprovalDeliveries(row.deliveries);
    if (deliveries.length === 0) {
      return true;
    }
    return deliveries.some((item) => item.status === "failed");
  });
}

export function originFromRow(value: unknown): ApprovalOrigin | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  return value as ApprovalOrigin;
}
