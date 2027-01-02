import "server-only";

import type { ActionEvent } from "chat";
import { parseSignedApprovalAction } from "@/lib/approvals/callback-sign";
import {
  approvalShortCode,
  parseApprovalCode,
} from "@/lib/approvals/codes";
import { syncApprovalDeliveries } from "@/lib/approvals/sync";
import { appUrl } from "@/lib/auth/app-url";
import {
  canDecideFromChannel,
  decisionReply,
} from "@/lib/channels/approval-message";
import { findChannelConnection } from "@/lib/channels/connections";
import {
  approvalShortCode as emailApprovalShortCode,
  parseEmailApprovalReply,
} from "@/lib/channels/email-inbound";
import { providerForThreadId } from "@/lib/channels/providers";
import type { MissionApproval } from "@/lib/db/schema";
import { decideMissionApproval } from "@/lib/missions/service";
import { getApproval, listPendingApprovals } from "@/lib/missions/store";

// Posts the card for a newly created approval. Delivery is owned by the
// dispatcher; this helper stays for reminders that already have a row.
export async function postApprovalCard(
  approval: MissionApproval
): Promise<boolean> {
  const { deliverApprovalCard } = await import("@/lib/approvals/deliver");
  const result = await deliverApprovalCard(approval.id);
  return result.deliveries.some((item) => item.status === "sent");
}

export function buildEmailApprovalCard(approval: MissionApproval) {
  const code = emailApprovalShortCode(approval.id);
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

async function decideFromOwner(input: {
  approval: MissionApproval;
  decision: "approved" | "rejected";
}): Promise<string> {
  const decided = await decideMissionApproval({
    approvalId: input.approval.id,
    decision: input.decision,
  });
  const current = (await getApproval(input.approval.id)) ?? input.approval;
  await syncApprovalDeliveries(current).catch(() => undefined);
  if (!decided) {
    return decisionReply({
      kind: "already-decided",
      status: current.status,
    });
  }
  return decisionReply({
    carriedOut:
      "carriedOut" in decided
        ? (decided as { carriedOut?: boolean }).carriedOut
        : undefined,
    decision: input.decision,
    kind: "decided",
    note: decided.decisionNote ?? undefined,
  });
}

export async function handleEmailApprovalReply({
  code,
  decision,
  thread,
  userId,
}: {
  code: string;
  decision: "approved" | "rejected";
  thread: { post: (text: string) => Promise<unknown> };
  userId: string;
}): Promise<void> {
  const pending = await listPendingApprovals(userId);
  const matches = pending.filter(
    (row) => emailApprovalShortCode(row.id) === code.toUpperCase()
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
  await thread.post(
    await decideFromOwner({
      approval,
      decision,
    })
  );
}

// A button press from a channel. Only the linked owner can decide.
export async function handleApprovalAction(event: ActionEvent): Promise<void> {
  const parsed = parseSignedApprovalAction(event.actionId);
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
    await reply(
      await decideFromOwner({
        approval,
        decision: parsed.decision,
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

// WhatsApp, iMessage, and email decide with a reply code. Returns true
// when the message was a decision and should not reach the agent.
export async function handleApprovalCodeMessage(input: {
  provider: string;
  text: string;
  thread: { post: (text: string) => Promise<unknown> };
  userId: string;
}): Promise<boolean> {
  if (input.provider === "email") {
    const parsed = parseEmailApprovalReply(input.text);
    if (!parsed) {
      return false;
    }
    await handleEmailApprovalReply({
      code: parsed.code,
      decision: parsed.decision,
      thread: input.thread,
      userId: input.userId,
    });
    return true;
  }
  if (input.provider !== "whatsapp" && input.provider !== "imessage") {
    return false;
  }
  const parsed = parseApprovalCode(input.text);
  if (!parsed) {
    return false;
  }
  const pending = await listPendingApprovals(input.userId);
  const matches = pending.filter(
    (row) => approvalShortCode(row.id) === parsed.code
  );
  if (matches.length !== 1) {
    await input.thread.post(
      matches.length === 0
        ? "No waiting approval has that code."
        : "More than one approval has that code. Decide it on the Missions page."
    );
    return true;
  }
  const [approval] = matches;
  if (!approval) {
    return true;
  }
  await input.thread.post(
    await decideFromOwner({
      approval,
      decision: parsed.decision,
    })
  );
  return true;
}
