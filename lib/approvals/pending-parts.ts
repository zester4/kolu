// Which saved chat parts mean an approval is still waiting. A status check
// such as tool-approvalStatus is not a pending card.

export type PendingApprovalPart = {
  approval?: { id?: unknown };
  output?: { approvalId?: unknown; status?: unknown };
  state?: unknown;
  type?: unknown;
};

export function storedApprovalIdFromPart(
  part: PendingApprovalPart
): string | null {
  const outputId = part.output?.approvalId;
  if (typeof outputId === "string" && outputId) {
    return outputId;
  }
  return null;
}

export function isPendingApprovalPart(part: PendingApprovalPart): boolean {
  if (part.type === "tool-approval-request") {
    return true;
  }
  if (part.state === "approval-requested") {
    return true;
  }
  if (part.type === "data-approval") {
    return true;
  }
  const storedId = storedApprovalIdFromPart(part);
  if (!storedId) {
    return false;
  }
  const status = part.output?.status;
  return status === undefined || status === "pending";
}

export function pendingApprovalReply(where: string): string {
  if (where === "the web chat") {
    return "This action is waiting for your approval. The card is in the web chat.";
  }
  return `This action is waiting for your approval. The card was posted in ${where}.`;
}
