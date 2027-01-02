import {
  isPendingApprovalPart,
  pendingApprovalReply,
} from "@/lib/approvals/pending-parts";
import type { DeliverableFile } from "@/lib/channels/durable-turn";
import { ownedPathnameFromUrl } from "@/lib/files/uploads";

export const CHANNEL_APPROVAL_REPLY =
  "This action is waiting for your approval. The card was posted in this chat.";

export const NO_UPDATE_REPLY =
  "I finished that task, but have no additional update.";

type SavedPart = {
  filename?: unknown;
  mediaType?: unknown;
  text?: unknown;
  type?: unknown;
  url?: unknown;
};

function nameOf(part: SavedPart, pathname: string): string {
  if (typeof part.filename === "string" && part.filename) {
    return part.filename;
  }
  const base = pathname.split("/").pop() ?? "";
  return (
    base.replace(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-/,
      ""
    ) || "file"
  );
}

export function channelTurnFromSavedParts(
  parts: unknown,
  userId: string,
  approvalWhere?: string
): { files: DeliverableFile[]; reply: string } {
  const saved = (Array.isArray(parts) ? parts : []) as SavedPart[];
  const text = saved
    .flatMap((part) =>
      part.type === "text" && typeof part.text === "string" ? [part.text] : []
    )
    .join("")
    .trim();
  const files: DeliverableFile[] = [];
  for (const part of saved) {
    if (part.type !== "file" || typeof part.url !== "string") {
      continue;
    }
    const pathname = ownedPathnameFromUrl(part.url, userId);
    if (!(pathname && typeof part.mediaType === "string")) {
      continue;
    }
    files.push({
      mediaType: part.mediaType as DeliverableFile["mediaType"],
      name: nameOf(part, pathname),
      pathname,
    });
  }
  const waitingForApproval = saved.some((part) => isPendingApprovalPart(part));
  if (waitingForApproval) {
    return {
      files,
      reply: approvalWhere
        ? pendingApprovalReply(approvalWhere)
        : CHANNEL_APPROVAL_REPLY,
    };
  }
  return { files, reply: text || NO_UPDATE_REPLY };
}
