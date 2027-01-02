import { createHmac, timingSafeEqual } from "node:crypto";
import type { ApprovalDecision } from "@/lib/channels/approval-message";

// Telegram callback_data is limited to 64 bytes. A UUID packs to 22 base64url
// characters, so the signed id is `a.<uuid>.<sig>` or `r.<uuid>.<sig>`.

const PACKED_UUID = /^[A-Za-z0-9_-]{22}$/;
const SIGNED_PATTERN = /^([ar])\.([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{8,32})$/;
const LEGACY_PATTERN =
  /^approval:(approve|reject):([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

export function approvalCallbackSecret(
  env: Record<string, string | undefined> = process.env
): string | null {
  const dedicated = env.APPROVAL_CALLBACK_SECRET?.trim();
  if (dedicated) {
    return dedicated;
  }
  const fallback = env.AUTH_SECRET?.trim();
  return fallback || null;
}

export function packApprovalId(approvalId: string): string | null {
  const hex = approvalId.replace(/-/g, "");
  if (!/^[0-9a-f]{32}$/i.test(hex)) {
    return null;
  }
  return Buffer.from(hex, "hex").toString("base64url");
}

export function unpackApprovalId(packed: string): string | null {
  if (!PACKED_UUID.test(packed)) {
    return null;
  }
  const bytes = Buffer.from(packed, "base64url");
  if (bytes.length !== 16) {
    return null;
  }
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function signatureFor(
  decision: ApprovalDecision,
  packedId: string,
  secret: string
): string {
  return createHmac("sha256", secret)
    .update(`${decision}:${packedId}`)
    .digest("base64url")
    .slice(0, 16);
}

export function signApprovalAction(
  decision: ApprovalDecision,
  approvalId: string,
  secret = approvalCallbackSecret()
): string {
  const packed = packApprovalId(approvalId);
  if (!(packed && secret)) {
    return `approval:${decision === "approved" ? "approve" : "reject"}:${approvalId}`;
  }
  const prefix = decision === "approved" ? "a" : "r";
  return `${prefix}.${packed}.${signatureFor(decision, packed, secret)}`;
}

export type ParsedApprovalAction = {
  approvalId: string;
  decision: ApprovalDecision;
  signed: boolean;
};

export function parseSignedApprovalAction(
  actionId: string,
  secret = approvalCallbackSecret()
): ParsedApprovalAction | null {
  const signed = SIGNED_PATTERN.exec(actionId);
  if (signed) {
    if (!secret) {
      return null;
    }
    const [, flag, packed, given] = signed;
    if (!packed || !given) {
      return null;
    }
    const decision: ApprovalDecision = flag === "a" ? "approved" : "rejected";
    const expected = signatureFor(decision, packed, secret);
    const left = Buffer.from(given);
    const right = Buffer.from(expected);
    if (left.length !== right.length || !timingSafeEqual(left, right)) {
      return null;
    }
    const approvalId = unpackApprovalId(packed);
    if (!approvalId) {
      return null;
    }
    return { approvalId, decision, signed: true };
  }
  const legacy = LEGACY_PATTERN.exec(actionId);
  if (!legacy) {
    return null;
  }
  return {
    approvalId: legacy[2].toLowerCase(),
    decision: legacy[1] === "approve" ? "approved" : "rejected",
    signed: false,
  };
}
