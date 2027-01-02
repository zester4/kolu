import { evaluateApprovalGate } from "@/lib/decisions/approval-gate";
import { loadApprovalMode } from "@/lib/decisions/approval-mode";
import { actionNeedsApprovalMode } from "@/lib/decisions/approval-policy";
import { logDecision } from "@/lib/decisions/audit";
import { decisionModelId, isDecisionsEnabled } from "@/lib/decisions/config";
import { shouldHoldForSafety } from "@/lib/decisions/enforce";
import { resolveUserRequest } from "@/lib/decisions/request-context";
import type { MissionAction } from "@/lib/missions/rules";
import { classifyBackgroundToolAsync } from "@/lib/policy/classify";

export { actionNeedsApprovalMode } from "@/lib/decisions/approval-policy";

const CONVERSATIONAL_TOOLS = new Set(["meetingSendChat", "send_meeting_chat"]);

function isBatchTool(name: string): boolean {
  return (
    /^[A-Z0-9_]+$/.test(name) || /MULTI_EXECUTE|EXECUTE_TOOL|BATCH/i.test(name)
  );
}

function batchHasInnerSlug(payload: unknown): boolean {
  if (!payload || typeof payload !== "object") {
    return false;
  }
  let found = false;
  const visit = (value: unknown) => {
    if (found || !value || typeof value !== "object") {
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        visit(item);
      }
      return;
    }
    const record = value as Record<string, unknown>;
    for (const key of ["tool_slug", "toolSlug", "slug"]) {
      if (typeof record[key] === "string" && record[key]) {
        found = true;
        return;
      }
    }
    for (const nested of Object.values(record)) {
      if (nested && typeof nested === "object") {
        visit(nested);
      }
    }
  };
  visit(payload);
  return found;
}

function finish(
  input: {
    chatId?: string | null;
    missionId?: string | null;
    name: string;
    userId: string;
  },
  allow: boolean,
  reason: string
): { allow: boolean; reason: string } {
  logDecision({
    chatId: input.chatId,
    kind: "approval",
    metadata: { allow, reason, toolName: input.name },
    missionId: input.missionId,
    modelId: decisionModelId(),
    outcome: allow ? "allow" : "ask",
    userId: input.userId,
  });
  return { allow, reason };
}

// Single source of truth for the three approval modes. When decisions are off,
// callers keep their previous policy and this returns ask=false only for the
// legacy chat tools handled elsewhere.
export async function unifiedApprovalDecision(input: {
  action?: MissionAction | string | null;
  chatId?: string | null;
  holdExternalSends?: boolean;
  missionId?: string | null;
  name: string;
  payload?: unknown;
  untrustedContent?: string | null;
  userId: string;
  userRequest?: string | null;
}): Promise<{ allow: boolean; reason: string }> {
  if (input.name === "forgetMemory" || input.name === "deleteMemoryFile") {
    return finish(input, false, "Memory deletion always asks the owner.");
  }

  if (CONVERSATIONAL_TOOLS.has(input.name)) {
    return finish(
      input,
      true,
      "Meeting chat is part of the conversation and does not wait for approval."
    );
  }

  const hinted = await classifyBackgroundToolAsync(input.name, input.payload);
  const composioName = isBatchTool(input.name);
  const action = composioName
    ? hinted
    : ((input.action as MissionAction | undefined) ?? hinted);
  const userRequest = await resolveUserRequest({
    chatId: input.chatId,
    userRequest: input.userRequest,
  });

  const payloadRecord =
    input.payload && typeof input.payload === "object"
      ? (input.payload as {
          followupRecap?: unknown;
          sourceKey?: unknown;
        })
      : null;
  const followupSend =
    payloadRecord?.followupRecap === true ||
    (typeof payloadRecord?.sourceKey === "string" &&
      /^(meeting|call):/.test(payloadRecord.sourceKey)) ||
    (Boolean(input.missionId) &&
      input.holdExternalSends === true &&
      (input.action === "send_followup" || input.action === "send_outreach"));
  if (followupSend) {
    const { decideFollowupSend } = await import("@/lib/followups/approval");
    const decision = await decideFollowupSend({
      missionId: input.missionId,
      payload: (input.payload ?? {}) as Record<string, unknown>,
      untrustedContent: input.untrustedContent,
      userId: input.userId,
    });
    return finish(input, decision.allow, decision.reason);
  }

  const ambiguousBatch =
    /MULTI_EXECUTE|EXECUTE_TOOL|BATCH/i.test(input.name) &&
    !batchHasInnerSlug(input.payload);

  if (!actionNeedsApprovalMode(action) && !ambiguousBatch) {
    const held = await shouldHoldForSafety({
      action,
      chatId: input.chatId,
      missionId: input.missionId,
      name: input.name,
      payload: input.payload,
      untrustedContent: input.untrustedContent,
      userId: input.userId,
      userRequest,
    });
    return held
      ? finish(input, false, "Prompt-injection guard held this action.")
      : finish(
          input,
          true,
          "Ordinary send, booking, create, update, or read. Not a payment, deletion, call, or meeting join."
        );
  }

  if (!isDecisionsEnabled()) {
    return finish(input, false, "Ask the owner.");
  }

  const held = await shouldHoldForSafety({
    action,
    chatId: input.chatId,
    missionId: input.missionId,
    name: input.name,
    payload: input.payload,
    untrustedContent: input.untrustedContent,
    userId: input.userId,
    userRequest,
  });
  if (held) {
    return finish(input, false, "Prompt-injection guard held this action.");
  }

  const approvalMode = await loadApprovalMode(input.userId);

  if (ambiguousBatch && approvalMode !== "always_ask") {
    const gate = await evaluateApprovalGate({
      action,
      approvalMode: "approve_for_me",
      chatId: input.chatId,
      missionId: input.missionId,
      name: input.name,
      payload: input.payload,
      untrustedContent:
        input.untrustedContent ?? JSON.stringify(input.payload ?? {}),
      userId: input.userId,
      userRequest,
    });
    if (gate.autoApprove) {
      return finish(input, true, gate.reason);
    }
    return finish(
      input,
      false,
      gate.reason || "This batch action is unclear, so the owner is asked."
    );
  }

  const gate = await evaluateApprovalGate({
    action,
    approvalMode,
    chatId: input.chatId,
    missionId: input.missionId,
    name: input.name,
    payload: input.payload,
    untrustedContent:
      input.untrustedContent ?? JSON.stringify(input.payload ?? {}),
    userId: input.userId,
    userRequest,
  });
  return finish(input, gate.autoApprove, gate.reason);
}
