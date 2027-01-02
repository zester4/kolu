import "server-only";

import { Client } from "@upstash/qstash";
import { approvalCodeHint } from "@/lib/approvals/codes";
import {
  approvalDestinations,
  deliveryWherePosted,
} from "@/lib/approvals/destinations";
import {
  type ApprovalDelivery,
  parseApprovalDeliveries,
  parseApprovalOrigin,
} from "@/lib/approvals/origin";
import {
  listApprovalsNeedingDelivery,
  saveApprovalDeliveries,
} from "@/lib/approvals/store";
import type { MissionApproval } from "@/lib/db/schema";
import { getApproval } from "@/lib/missions/store";
import { qstashDeduplicationId } from "@/lib/qstash/ids";
import { qstashWorkerUrl } from "@/lib/qstash/origin";

export const APPROVAL_DELIVER_PATH = "/api/approvals/deliver" as const;

type DeliveryPoster = (input: {
  approval: MissionApproval;
  destination: string;
  kind: "channel" | "web";
  threadId?: string;
}) => Promise<{ messageId?: string }>;

let posterForTests: DeliveryPoster | null = null;

export function setApprovalPosterForTests(poster: DeliveryPoster | null) {
  posterForTests = poster;
}

async function postChannelCard(
  approval: MissionApproval,
  threadId: string
): Promise<{ messageId?: string }> {
  const { channelBot } = await import("@/lib/channels/bot");
  const { providerForThreadId } = await import("@/lib/channels/providers");
  const { buildApprovalCard, buildEmailApprovalCard } = await import(
    "@/lib/channels/approval-card"
  );
  const provider = providerForThreadId(threadId);
  const card =
    provider === "email"
      ? buildEmailApprovalCard(approval)
      : buildApprovalCard(
          approval.id,
          approval.summary,
          approval.reason,
          approval.payload
        );
  const sent = await channelBot.thread(threadId).post(card);
  const messageId =
    sent && typeof sent === "object" && "id" in sent
      ? String((sent as { id: unknown }).id)
      : undefined;
  if (provider === "whatsapp" || provider === "imessage") {
    await channelBot
      .thread(threadId)
      .post(approvalCodeHint(approval.id))
      .catch(() => undefined);
  }
  return { messageId };
}

async function postWebFallback(
  approval: MissionApproval,
  chatId: string | undefined
): Promise<{ messageId?: string }> {
  if (!chatId) {
    return {};
  }
  const { getMessagesByChatId, upsertMessage } = await import(
    "@/lib/db/queries"
  );
  const messages = await getMessagesByChatId({ id: chatId });
  const lastAssistant = [...messages]
    .reverse()
    .find((item) => item.role === "assistant");
  const part = {
    data: {
      approvalId: approval.id,
      summary: approval.summary,
    },
    type: "data-approval",
  };
  if (lastAssistant) {
    const parts = Array.isArray(lastAssistant.parts)
      ? [...(lastAssistant.parts as unknown[]), part]
      : [part];
    await upsertMessage({
      message: {
        ...lastAssistant,
        parts,
      },
    });
    return { messageId: lastAssistant.id };
  }
  const id = crypto.randomUUID();
  await upsertMessage({
    message: {
      attachments: [],
      chatId,
      createdAt: new Date(),
      id,
      parts: [part],
      role: "assistant",
    },
  });
  return { messageId: id };
}

export async function deliverApprovalCard(
  approvalId: string
): Promise<{ deliveries: ApprovalDelivery[]; where: string }> {
  const approval = await getApproval(approvalId);
  if (approval?.status !== "pending") {
    return { deliveries: [], where: "the web chat" };
  }
  const origin = parseApprovalOrigin(approval.origin);
  const { getPreferredChannelForUser } = await import("@/lib/channels/bot");
  const preferred = await getPreferredChannelForUser(approval.userId);
  const destinations = approvalDestinations({
    origin,
    preferred: preferred?.threadId
      ? { provider: preferred.provider, threadId: preferred.threadId }
      : null,
  });
  const previous = parseApprovalDeliveries(approval.deliveries);
  const deliveries: ApprovalDelivery[] = [];

  const posted = await Promise.all(
    destinations.map(async (destination) => {
      const already = previous.find(
        (item) =>
          item.destination === destination.destination && item.status === "sent"
      );
      if (already) {
        return already;
      }
      try {
        const result = posterForTests
          ? await posterForTests({
              approval,
              destination: destination.destination,
              kind: destination.kind,
              threadId: destination.threadId,
            })
          : destination.kind === "channel" && destination.threadId
            ? await postChannelCard(approval, destination.threadId)
            : await postWebFallback(approval, origin?.chatId);
        return {
          destination: destination.destination,
          messageId: result.messageId,
          provider: destination.provider,
          status: "sent" as const,
          threadId: destination.threadId,
        };
      } catch (error) {
        const { provider } = destination;
        if (
          provider === "whatsapp" &&
          destination.threadId &&
          process.env.WHATSAPP_UPDATE_TEMPLATE
        ) {
          try {
            const { postChannelUpdate } = await import("@/lib/channels/bot");
            await postChannelUpdate({
              text: `${approval.summary}\n${approvalCodeHint(approval.id)}`,
              threadId: destination.threadId,
            });
            return {
              destination: destination.destination,
              provider,
              status: "sent" as const,
              threadId: destination.threadId,
            };
          } catch {
            // Fall through to the failed record and the web fallback.
          }
        }
        return {
          destination: destination.destination,
          error: error instanceof Error ? error.message : "delivery failed",
          provider: destination.provider,
          status: "failed" as const,
          threadId: destination.threadId,
        };
      }
    })
  );
  deliveries.push(...posted);

  const anySent = deliveries.some((item) => item.status === "sent");
  if (!anySent && origin?.chatId) {
    try {
      const fallback = await postWebFallback(approval, origin.chatId);
      deliveries.push({
        destination: `web:${origin.chatId}`,
        messageId: fallback.messageId,
        status: "sent",
      });
    } catch (error) {
      deliveries.push({
        destination: `web:${origin.chatId}`,
        error: error instanceof Error ? error.message : "delivery failed",
        status: "failed",
      });
    }
  }

  await saveApprovalDeliveries(approval.id, deliveries);
  return {
    deliveries,
    where: deliveryWherePosted(destinations),
  };
}

export async function enqueueApprovalDelivery(
  approval: MissionApproval
): Promise<void> {
  const url = qstashWorkerUrl(APPROVAL_DELIVER_PATH);
  const token = process.env.QSTASH_TOKEN;
  if (url && token) {
    const client = new Client({ token });
    await client.publishJSON({
      body: { approvalId: approval.id },
      deduplicationId: qstashDeduplicationId("approval-deliver", approval.id),
      retries: 3,
      url,
    });
    return;
  }
  await deliverApprovalCard(approval.id);
}

export async function retryFailedApprovalDeliveries(): Promise<{
  retried: number;
}> {
  const rows = await listApprovalsNeedingDelivery();
  await Promise.all(rows.map((row) => deliverApprovalCard(row.id)));
  return { retried: rows.length };
}
