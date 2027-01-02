import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import { persistChatToolApprovals } from "@/lib/approvals/chat-hold";
import { findApprovalByChatToolCall } from "@/lib/approvals/store";
import {
  forbiddenManager,
  memberUserId,
  workspaceManagerId,
} from "@/lib/auth/member-access";
import { planDenial } from "@/lib/billing/plan-denial";
import { decideMissionApproval } from "@/lib/missions/service";

const bodySchema = z.object({
  chatId: z.string().uuid(),
  decision: z.enum(["approved", "rejected"]),
  input: z.record(z.string(), z.unknown()).optional(),
  sdkApprovalId: z.string().optional(),
  toolCallId: z.string().min(1),
  toolName: z.string().min(1),
});

export async function POST(request: Request) {
  const session = await auth();
  const denial = await planDenial(session);
  if (denial) {
    return denial;
  }
  const actorId = memberUserId(session);
  if (!actorId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const userId = workspaceManagerId(session);
  if (!userId) {
    return forbiddenManager();
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid decision" }, { status: 400 });
  }
  await persistChatToolApprovals({
    chatId: parsed.data.chatId,
    parts: [
      {
        approval: { id: parsed.data.sdkApprovalId },
        input: parsed.data.input ?? {},
        state: "approval-requested",
        toolCallId: parsed.data.toolCallId,
        type: `tool-${parsed.data.toolName}`,
      },
    ],
    provider: "web",
    userId,
  });
  const approval = await findApprovalByChatToolCall({
    chatId: parsed.data.chatId,
    toolCallId: parsed.data.toolCallId,
    userId,
  });
  if (!approval) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  const decided = await decideMissionApproval({
    approvalId: approval.id,
    decision: parsed.data.decision,
  });
  if (!decided) {
    return Response.json({ error: "already decided" }, { status: 409 });
  }
  return Response.json({ approval: decided });
}
