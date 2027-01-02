import "server-only";

import { and, desc, eq } from "drizzle-orm";
import { db, updateMessage } from "@/lib/db/queries";
import { message } from "@/lib/db/schema";

type ChatPart = {
  approval?: { approved?: boolean; id?: string; reason?: string };
  output?: unknown;
  state?: string;
  toolCallId?: string;
  type?: string;
};

export async function markChatApprovalDecided(input: {
  approved: boolean;
  chatId: string;
  output?: unknown;
  toolCallId: string;
}): Promise<boolean> {
  const rows = await db
    .select()
    .from(message)
    .where(and(eq(message.chatId, input.chatId), eq(message.role, "assistant")))
    .orderBy(desc(message.createdAt))
    .limit(20);
  return markNext(rows, 0, input);
}

async function markNext(
  rows: { id: string; parts: unknown }[],
  index: number,
  input: {
    approved: boolean;
    output?: unknown;
    toolCallId: string;
  }
): Promise<boolean> {
  const row = rows.at(index);
  if (!row) {
    return false;
  }
  if (!Array.isArray(row.parts)) {
    return markNext(rows, index + 1, input);
  }
  let changed = false;
  const parts = (row.parts as ChatPart[]).map((part) => {
    if (part.toolCallId !== input.toolCallId) {
      return part;
    }
    if (
      part.state === "output-available" ||
      part.state === "output-denied" ||
      part.state === "approval-responded"
    ) {
      return part;
    }
    changed = true;
    if (!input.approved) {
      return {
        ...part,
        approval: {
          ...(part.approval ?? {}),
          approved: false,
          reason: "Declined.",
        },
        state: "output-denied",
      };
    }
    if (input.output !== undefined) {
      return {
        ...part,
        approval: { ...(part.approval ?? {}), approved: true },
        output: input.output,
        state: "output-available",
      };
    }
    return {
      ...part,
      approval: { ...(part.approval ?? {}), approved: true },
      state: "approval-responded",
    };
  });
  if (changed) {
    await updateMessage({ id: row.id, parts });
    return true;
  }
  return markNext(rows, index + 1, input);
}
