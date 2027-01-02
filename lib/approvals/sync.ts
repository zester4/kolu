import "server-only";

import {
  type ApprovalDelivery,
  parseApprovalDeliveries,
  parseApprovalOrigin,
} from "@/lib/approvals/origin";
import { saveApprovalDeliveries } from "@/lib/approvals/store";
import { decisionReply } from "@/lib/channels/approval-message";
import type { MissionApproval } from "@/lib/db/schema";

function resultText(approval: MissionApproval): string {
  if (approval.status === "expired") {
    return "This approval expired.";
  }
  if (approval.status === "rejected") {
    return decisionReply({ decision: "rejected", kind: "decided" });
  }
  if (
    approval.status === "approved" ||
    approval.status === "sending" ||
    approval.status === "sent"
  ) {
    return decisionReply({
      carriedOut: approval.status === "sent" ? true : undefined,
      decision: "approved",
      kind: "decided",
      note: approval.decisionNote ?? undefined,
    });
  }
  if (approval.status === "failed") {
    return (
      approval.decisionNote ?? "Approved, but it could not be carried out."
    );
  }
  return `This approval is ${approval.status}.`;
}

async function syncOne(
  approval: MissionApproval,
  delivery: ApprovalDelivery,
  text: string
): Promise<ApprovalDelivery> {
  if (delivery.status !== "sent" && delivery.status !== "updated") {
    return delivery;
  }
  try {
    const { channelBot } = await import("@/lib/channels/bot");
    if (
      delivery.threadId &&
      delivery.messageId &&
      (delivery.provider === "telegram" ||
        delivery.provider === "slack" ||
        delivery.provider === "discord")
    ) {
      const adapter = channelBot.getAdapter(delivery.provider);
      if (adapter) {
        await adapter.editMessage(delivery.threadId, delivery.messageId, text);
      } else {
        await channelBot.thread(delivery.threadId).post(text);
      }
    } else if (delivery.threadId) {
      // WhatsApp, iMessage, and email cannot edit a delivered card, so the
      // result is a short follow-up on the same thread.
      await channelBot.thread(delivery.threadId).post(text);
    } else if (delivery.destination.startsWith("web:")) {
      const origin = parseApprovalOrigin(approval.origin);
      if (origin?.chatId && delivery.messageId) {
        const { getMessageById, updateMessage } = await import(
          "@/lib/db/queries"
        );
        const [saved] = await getMessageById({ id: delivery.messageId });
        if (saved && Array.isArray(saved.parts)) {
          await updateMessage({
            id: saved.id,
            parts: [
              ...(saved.parts as unknown[]),
              {
                data: {
                  approvalId: approval.id,
                  status: approval.status,
                },
                type: "data-approval",
              },
            ],
          });
        }
      }
    }
    return { ...delivery, status: "updated" };
  } catch {
    return delivery;
  }
}

export async function syncApprovalDeliveries(
  approval: MissionApproval
): Promise<void> {
  const deliveries = parseApprovalDeliveries(approval.deliveries);
  if (deliveries.length === 0) {
    return;
  }
  const text = resultText(approval);
  const next = await Promise.all(
    deliveries.map((delivery) => syncOne(approval, delivery, text))
  );
  await saveApprovalDeliveries(approval.id, next);
}
