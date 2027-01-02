import { Actions, Button, Card, CardText } from "chat";
import { signApprovalAction } from "@/lib/approvals/callback-sign";
import { appUrl } from "@/lib/auth/app-url";
import { approvalShortCode } from "@/lib/channels/email-inbound";
import type { MissionApproval } from "@/lib/db/schema";

// The card shown in the owner's channel: the summary, with Approve and Decline.
export function buildApprovalCard(
  approvalId: string,
  summary: string,
  reason: string | null,
  payload?: Record<string, unknown> | null
) {
  const recipients = Array.isArray(payload?.recipients)
    ? payload.recipients
        .map((item) =>
          item && typeof item === "object" && "address" in item
            ? String((item as { address: unknown }).address)
            : ""
        )
        .filter(Boolean)
        .join(", ")
    : "";
  const channel = typeof payload?.channel === "string" ? payload.channel : "";
  const mailbox =
    payload?.mailbox === "outlook"
      ? "Outlook"
      : payload?.mailbox === "gmail"
        ? "Gmail"
        : payload?.toolName === "OUTLOOK_SEND_EMAIL"
          ? "Outlook"
          : payload?.toolName === "GMAIL_SEND_EMAIL"
            ? "Gmail"
            : "";
  const draft =
    (typeof payload?.body === "string" && payload.body) ||
    (typeof payload?.draft === "string" && payload.draft) ||
    "";
  const subject = typeof payload?.subject === "string" ? payload.subject : "";
  const detail = [
    recipients ? `To: ${recipients}` : null,
    channel ? `Channel: ${channel}` : null,
    mailbox ? `Mailbox: ${mailbox}` : null,
    typeof payload?.accountLabel === "string" && payload.accountLabel
      ? `Account: ${payload.accountLabel}`
      : null,
    subject ? `Subject: ${subject}` : null,
    draft || null,
  ]
    .filter(Boolean)
    .join("\n");
  const body =
    (detail || summary).trim().slice(0, 1500) ||
    "An action is waiting for your decision.";
  const why = reason?.trim().slice(0, 500);
  return Card({
    children: [
      ...(why ? [CardText({ children: `Why: ${why}` })] : []),
      CardText({ children: body }),
      Actions({
        children: [
          Button({
            id: signApprovalAction("approved", approvalId),
            label: "Approve",
            style: "primary",
          }),
          Button({
            id: signApprovalAction("rejected", approvalId),
            label: "Decline",
          }),
        ],
      }),
    ],
    title: "Approval needed",
  });
}

// Email has no buttons. The card carries a Missions link and reply codes.
export function buildEmailApprovalCard(approval: MissionApproval) {
  const code = approvalShortCode(approval.id);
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
