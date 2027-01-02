// WhatsApp and iMessage have no reliable buttons, so the owner replies with an
// exact code. A bare "yes" is never treated as a decision.

const CODE_PATTERN = /^(APPROVE|REJECT)\s+([A-F0-9]{4})$/i;

export type ApprovalCode = {
  code: string;
  decision: "approved" | "rejected";
};

export function approvalShortCode(approvalId: string): string {
  return approvalId.replace(/-/g, "").slice(0, 4).toUpperCase();
}

export function parseApprovalCode(text: string): ApprovalCode | null {
  const match = CODE_PATTERN.exec(text.trim());
  if (!match) {
    return null;
  }
  return {
    code: match[2].toUpperCase(),
    decision: match[1].toUpperCase() === "APPROVE" ? "approved" : "rejected",
  };
}

export function approvalCodeHint(approvalId: string): string {
  const code = approvalShortCode(approvalId);
  return `Reply APPROVE ${code} or REJECT ${code}.`;
}
