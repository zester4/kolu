import "server-only";

import { chatToolNeedsBrowserContinuation } from "@/lib/approvals/browser-tools";
import { originFromChatContext } from "@/lib/approvals/origin";
import { findApprovalByChatToolCall } from "@/lib/approvals/store";
import { createApproval } from "@/lib/missions/store";
import { classifyBackgroundTool } from "@/lib/policy/classify";

type HoldPart = {
  approval?: { id?: unknown };
  input?: unknown;
  state?: unknown;
  toolCallId?: unknown;
  type?: unknown;
};

export async function persistChatToolApprovals(input: {
  channel?: boolean;
  chatId: string;
  group?: boolean;
  parts: HoldPart[];
  provider?: string | null;
  threadId?: string | null;
  userId: string;
}): Promise<void> {
  const origin = originFromChatContext(input);
  const held = input.parts.filter(
    (part) =>
      part.state === "approval-requested" &&
      typeof part.toolCallId === "string" &&
      part.toolCallId
  );
  await Promise.all(
    held.map(async (part) => {
      const toolCallId =
        typeof part.toolCallId === "string" ? part.toolCallId : "";
      const existing = await findApprovalByChatToolCall({
        chatId: input.chatId,
        toolCallId,
        userId: input.userId,
      });
      if (existing) {
        return;
      }
      const toolName =
        typeof part.type === "string"
          ? part.type.replace(/^tool-/, "")
          : "tool";
      const payload =
        part.input && typeof part.input === "object"
          ? (part.input as Record<string, unknown>)
          : {};
      await createApproval({
        action: classifyBackgroundTool(toolName, payload),
        idempotencyKey: `chat:${input.chatId}:${toolCallId}`,
        missionId: null,
        origin,
        payload: {
          browserContinuation: chatToolNeedsBrowserContinuation(toolName),
          chatId: input.chatId,
          input: payload,
          sdkApprovalId:
            typeof part.approval?.id === "string" ? part.approval.id : null,
          toolCallId,
          toolName,
        },
        reason: `The chat asked to run ${toolName}.`,
        summary: `${toolName}: ${JSON.stringify(payload).slice(0, 1800)}`,
        userId: input.userId,
      });
    })
  );
}
