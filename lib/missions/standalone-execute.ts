import "server-only";

import type { ToolSet } from "ai";
import { and, eq, isNull } from "drizzle-orm";
import { getAppsAgentTools } from "@/lib/ai/tools/apps";
import { getUserTimeZone } from "@/lib/business/store";
import { db } from "@/lib/db/queries";
import {
  type MissionApproval,
  meeting,
  missionApproval,
} from "@/lib/db/schema";
import { meetingActionNotice } from "@/lib/meetings/action-notice";
import { sendMeetingMessage } from "@/lib/meetings/recall";
import { nativeMissionTools } from "@/lib/missions/native-tools";
import {
  claimApprovalForSend,
  finishApprovalSend,
  getApproval,
} from "@/lib/missions/store";
import { notifyOwnerNow } from "@/lib/owner/notify";

export type StandaloneExecuteResult = {
  note: string;
  ok: boolean;
  status: "failed" | "noop" | "sent" | "unknown";
};

type ToolRunner = (input: {
  appSlugs?: string[];
  payload: unknown;
  toolName: string;
  userId: string;
}) => Promise<unknown>;

let toolRunnerForTests: ToolRunner | null = null;
let meetingChatForTests:
  | ((input: {
      meetingId: string;
      message: string;
      userId: string;
    }) => Promise<unknown>)
  | null = null;
let ownerNoticeForTests:
  | ((input: { text: string; userId: string }) => Promise<void>)
  | null = null;

export function setStandaloneToolRunnerForTests(runner: ToolRunner | null) {
  toolRunnerForTests = runner;
}

export function setMeetingChatForTests(
  runner:
    | ((input: {
        meetingId: string;
        message: string;
        userId: string;
      }) => Promise<unknown>)
    | null
) {
  meetingChatForTests = runner;
}

export function setStandaloneOwnerNoticeForTests(
  notice: ((input: { text: string; userId: string }) => Promise<void>) | null
) {
  ownerNoticeForTests = notice;
}

function payloadOf(row: MissionApproval): {
  appSlugs?: string[];
  callId?: string;
  input: unknown;
  meetingId?: string;
  toolName: string;
} | null {
  const { payload } = row;
  if (!payload || typeof payload.toolName !== "string") {
    return null;
  }
  return {
    appSlugs: Array.isArray(payload.appSlugs)
      ? payload.appSlugs.filter(
          (item): item is string => typeof item === "string"
        )
      : undefined,
    callId: typeof payload.callId === "string" ? payload.callId : undefined,
    input: payload.input,
    meetingId:
      typeof payload.meetingId === "string" ? payload.meetingId : undefined,
    toolName: payload.toolName,
  };
}

function failedResult(result: unknown): string | null {
  if (!result || typeof result !== "object") {
    return null;
  }
  const record = result as Record<string, unknown>;
  if (record.successful === false) {
    return typeof record.error === "string"
      ? record.error
      : "The connected app reported that the action failed.";
  }
  if (typeof record.error === "string" && record.error.trim()) {
    return record.error;
  }
  return null;
}

async function meetingHasEnded(meetingId: string, userId: string) {
  const [row] = await db
    .select({ status: meeting.status, userId: meeting.userId })
    .from(meeting)
    .where(eq(meeting.id, meetingId))
    .limit(1);
  if (!row || row.userId !== userId) {
    return true;
  }
  return ["done", "fatal", "call_ended", "left", "scheduled"].includes(
    row.status
  );
}

async function runStoredTool(input: {
  appSlugs?: string[];
  payload: unknown;
  toolName: string;
  userId: string;
}): Promise<unknown> {
  if (toolRunnerForTests) {
    return toolRunnerForTests(input);
  }
  const tools: ToolSet = {
    ...(await getAppsAgentTools(input.userId, input.appSlugs)),
    ...nativeMissionTools(
      input.userId,
      (await getUserTimeZone(input.userId)) ?? "UTC"
    ),
  };
  if (!tools[input.toolName]?.execute) {
    const { buildChatTools } = await import("@/lib/ai/chat-tools");
    const chatTools = buildChatTools({
      apps: await getAppsAgentTools(input.userId, input.appSlugs),
      context: {
        chatId: "approval",
        includeChusky: false,
        modelId: "openai/gpt-6-luna",
        providerOptions: {},
        supportsTools: true,
        userId: input.userId,
        userType: "regular",
      },
      dataStream: {
        write: () => undefined,
      } as never,
      session: {
        expires: new Date(0).toISOString(),
        user: { id: input.userId, type: "regular" },
      } as never,
    });
    Object.assign(tools, chatTools);
  }
  const tool = tools[input.toolName];
  if (!tool?.execute) {
    return {
      error: "Not carried out: that tool is no longer available.",
    };
  }
  return tool.execute(
    input.payload as never,
    {
      messages: [],
      toolCallId: `approval-${input.toolName}`,
    } as never
  );
}

async function notify(userId: string, text: string, approvalId: string) {
  if (ownerNoticeForTests) {
    await ownerNoticeForTests({ text, userId });
    return;
  }
  await notifyOwnerNow({
    dedupeKey: `approval-exec:${approvalId}`,
    text,
    userId,
  }).catch(() => undefined);
}

function successNote(toolName: string, payload: unknown): string {
  const notice = meetingActionNotice({
    name: toolName,
    payload,
    surface: "meeting",
  });
  if (!notice) {
    return "Approved and carried out.";
  }
  return `Approved and ${notice.charAt(0).toLowerCase()}${notice.slice(1)}`;
}

// Executes an approved meeting, call, or other standalone tool approval once.
// Duplicate deliveries find the row already claimed and do nothing.
export async function executeStandaloneApproval(
  approvalId: string
): Promise<StandaloneExecuteResult> {
  const approval = await getApproval(approvalId);
  if (!approval || approval.missionId) {
    return {
      note: "No standalone approval to carry out.",
      ok: false,
      status: "noop",
    };
  }
  if (
    approval.status === "sent" ||
    approval.status === "failed" ||
    approval.status === "unknown" ||
    approval.status === "rejected" ||
    approval.status === "expired"
  ) {
    return {
      note: approval.decisionNote ?? `Already ${approval.status}.`,
      ok: approval.status === "sent",
      status: "noop",
    };
  }
  if (approval.status === "sending") {
    return {
      note: "This approval is already being carried out.",
      ok: false,
      status: "noop",
    };
  }
  if (approval.status !== "approved") {
    return {
      note: "This approval is not approved.",
      ok: false,
      status: "noop",
    };
  }

  const stored = payloadOf(approval);
  if (!stored) {
    return {
      note: "This approval has no stored tool call to carry out.",
      ok: false,
      status: "noop",
    };
  }

  const claimed = await claimApprovalForSend(approval.id);
  if (!claimed) {
    const current = await getApproval(approval.id);
    return {
      note: current?.decisionNote ?? "Already carried out.",
      ok: current?.status === "sent",
      status: "noop",
    };
  }

  try {
    if (stored.toolName === "send_meeting_chat") {
      const { meetingId } = stored;
      const message =
        stored.input &&
        typeof stored.input === "object" &&
        typeof (stored.input as { message?: unknown }).message === "string"
          ? (stored.input as { message: string }).message
          : "";
      if (!meetingId || !message) {
        const note =
          "Couldn't post to the meeting chat: the stored message is incomplete.";
        await finishApprovalSend(approval.id, "failed", note);
        await notify(approval.userId, note, approval.id);
        return { note, ok: false, status: "failed" };
      }
      if (await meetingHasEnded(meetingId, approval.userId)) {
        const note =
          "Couldn't post to the meeting chat: the meeting has ended.";
        await finishApprovalSend(approval.id, "failed", note);
        await notify(approval.userId, note, approval.id);
        return { note, ok: false, status: "failed" };
      }
      if (meetingChatForTests) {
        await meetingChatForTests({
          meetingId,
          message,
          userId: approval.userId,
        });
      } else {
        await sendMeetingMessage(approval.userId, meetingId, message);
      }
      const note = "Approved and posted the meeting chat message.";
      await finishApprovalSend(approval.id, "sent", note);
      await notify(approval.userId, note, approval.id);
      return { note, ok: true, status: "sent" };
    }

    const result = await runStoredTool({
      appSlugs: stored.appSlugs,
      payload: stored.input,
      toolName: stored.toolName,
      userId: approval.userId,
    });
    const error = failedResult(result);
    if (error) {
      const note = `Couldn't carry out the approved action: ${error}`.slice(
        0,
        500
      );
      await finishApprovalSend(approval.id, "failed", note);
      await notify(approval.userId, note, approval.id);
      return { note, ok: false, status: "failed" };
    }
    const note = successNote(stored.toolName, stored.input);
    await finishApprovalSend(approval.id, "sent", note);
    const payload = approval.payload as {
      chatId?: unknown;
      toolCallId?: unknown;
    } | null;
    if (
      typeof payload?.chatId === "string" &&
      typeof payload.toolCallId === "string"
    ) {
      const { markChatApprovalDecided } = await import(
        "@/lib/approvals/chat-message"
      );
      await markChatApprovalDecided({
        approved: true,
        chatId: payload.chatId,
        output: result,
        toolCallId: payload.toolCallId,
      }).catch(() => undefined);
    }
    await notify(approval.userId, note, approval.id);
    return { note, ok: true, status: "sent" };
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    const endedChat =
      stored.toolName === "send_meeting_chat" &&
      /meeting has ended/i.test(message);
    const note = endedChat
      ? "Couldn't post to the meeting chat: the meeting has ended."
      : `Couldn't carry out the approved action: ${message}`.slice(0, 500);
    await finishApprovalSend(approval.id, "failed", note);
    await notify(approval.userId, note, approval.id);
    return { note, ok: false, status: "failed" };
  }
}

export function listStuckStandaloneApprovals(userId?: string) {
  const filters = [
    isNull(missionApproval.missionId),
    eq(missionApproval.status, "approved"),
  ];
  if (userId) {
    filters.push(eq(missionApproval.userId, userId));
  }
  return db
    .select()
    .from(missionApproval)
    .where(and(...filters));
}
