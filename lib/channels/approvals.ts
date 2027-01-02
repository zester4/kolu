import "server-only";

import type { ActionEvent, Thread } from "chat";
import { appUrl } from "@/lib/auth/app-url";
import { buildApprovalCard } from "@/lib/channels/approval-card";
import {
  canDecideFromChannel,
  decisionReply,
  parseApprovalAction,
} from "@/lib/channels/approval-message";
import { findChannelConnection } from "@/lib/channels/connections";
import { isDiscordGuildThreadId } from "@/lib/channels/discord-ids";
import { approvalShortCode } from "@/lib/channels/email-inbound";
import { providerForThreadId } from "@/lib/channels/providers";
import type { MissionApproval } from "@/lib/db/schema";
import { decideMissionApproval } from "@/lib/missions/service";
import { getApproval, listPendingApprovals } from "@/lib/missions/store";

// An approval shows in the owner's preferred channel as a card with Approve and Decline. A press is
// decided by the same function as the chat and the Missions page, so every surface agrees.

// Posts the card for a newly created approval. A failed post never fails the run that asked for it;
// the approval is still on the chat and Missions pages.
export async function postApprovalCard(
  approval: MissionApproval
): Promise<boolean> {
  try {
    const { getPreferredChannelForUser, channelBot } = await import(
      "@/lib/channels/bot"
    );
    const preferred = await getPreferredChannelForUser(approval.userId);
    if (!preferred?.threadId) {
      return false;
    }
    const thread = channelBot.thread(preferred.threadId);
    if (isDiscordGuildThreadId(preferred.threadId)) {
      await thread.post(
        "An approval is waiting. Open Yed, or the direct message with this bot, to decide."
      );
      return true;
    }
    if (providerForThreadId(preferred.threadId) === "email") {
      await thread.post(buildEmailApprovalCard(approval));
      return true;
    }
    await thread.post(
      buildApprovalCard(
        approval.id,
        approval.summary,
        approval.reason,
        approval.payload
      )
    );
    return true;
  } catch (error) {
    console.error("[approvals] Unable to post the approval to the channel", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
    return false;
  }
}

function buildEmailApprovalCard(approval: MissionApproval) {
  const code = approvalShortCode(approval.id);
  const href = appUrl("/missions");
  return {
    card: {
      children: [
        {
          content:
            approval.summary || "An action is waiting for your decision.",
          type: "text" as const,
        },
        { type: "divider" as const },
        {
          children: [
            {
              label: "Review in Yed",
              type: "link-button" as const,
              url: href,
            },
          ],
          type: "actions" as const,
        },
        {
          content: `Reply APPROVE ${code} or REJECT ${code}.`,
          type: "text" as const,
        },
      ],
      title: "Approval needed",
      type: "card" as const,
    },
    fallbackText: `Approval needed. Reply APPROVE ${code} or REJECT ${code}. ${href}`,
  };
}

export async function handleEmailApprovalReply({
  code,
  decision,
  thread,
  userId,
}: {
  code: string;
  decision: "approved" | "rejected";
  thread: Thread;
  userId: string;
}): Promise<void> {
  const pending = await listPendingApprovals(userId);
  const matches = pending.filter(
    (row) => approvalShortCode(row.id) === code.toUpperCase()
  );
  const approval = matches.length === 1 ? matches.at(0) : undefined;
  if (!approval) {
    await thread.post(
      matches.length > 1
        ? "More than one approval matches that code. Open Yed → Missions to decide."
        : "That approval code is not waiting. Open Yed → Missions to see what is pending."
    );
    return;
  }
  if (!canDecideFromChannel(userId, approval.userId)) {
    await thread.post(decisionReply({ kind: "not-owner" }));
    return;
  }
  const decided = await decideMissionApproval({
    approvalId: approval.id,
    decision,
  });
  if (!decided) {
    const current = await getApproval(approval.id);
    await thread.post(
      decisionReply({
        kind: "already-decided",
        status: current?.status ?? "decided",
      })
    );
    return;
  }
  await thread.post(
    decisionReply({
      carriedOut:
        "carriedOut" in decided
          ? (decided as { carriedOut?: boolean }).carriedOut
          : undefined,
      decision,
      kind: "decided",
      note: decided.decisionNote ?? undefined,
    })
  );
}

// A button press from a channel. Only the linked owner can decide; the answer is posted in the thread.
export async function handleApprovalAction(event: ActionEvent): Promise<void> {
  const parsed = parseApprovalAction(event.actionId);
  if (!parsed) {
    return;
  }
  const reply = async (text: string) => {
    await event.thread?.post(text).catch(() => undefined);
  };
  try {
    const approval = await getApproval(parsed.approvalId);
    if (!approval) {
      await reply(decisionReply({ kind: "not-found" }));
      return;
    }
    const provider = providerForThreadId(event.threadId);
    const externalTenantId = event.thread?.channel?.id;
    const externalUserId = event.user?.userId;
    const connection =
      provider && externalTenantId && externalUserId
        ? await findChannelConnection({
            externalTenantId,
            externalUserId,
            provider,
          })
        : null;
    if (!canDecideFromChannel(connection?.userId ?? null, approval.userId)) {
      await reply(decisionReply({ kind: "not-owner" }));
      return;
    }
    if (isDiscordGuildThreadId(event.threadId)) {
      await reply(
        "Decide this approval in the direct message with the bot, or on the Missions page."
      );
      return;
    }
    const decided = await decideMissionApproval({
      approvalId: approval.id,
      decision: parsed.decision,
    });
    if (!decided) {
      const current = await getApproval(approval.id);
      await reply(
        decisionReply({
          kind: "already-decided",
          status: current?.status ?? "decided",
        })
      );
      return;
    }
    await reply(
      decisionReply({
        carriedOut:
          "carriedOut" in decided
            ? (decided as { carriedOut?: boolean }).carriedOut
            : undefined,
        decision: parsed.decision,
        kind: "decided",
        note: decided.decisionNote ?? undefined,
      })
    );
  } catch (error) {
    console.error(
      "[approvals] Unable to decide the approval from the channel",
      {
        errorName: error instanceof Error ? error.name : "UnknownError",
      }
    );
    await reply(
      "Something went wrong deciding this approval. Try again from the Missions page."
    );
  }
}
