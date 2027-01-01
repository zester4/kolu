import type { ApprovalMode } from "@/lib/decisions/types";
import type { MissionAction } from "@/lib/missions/rules";

// Payments, deletions, phone calls, and meeting joins follow the owner's
// approval mode. Ordinary sends, bookings, creates, and updates run.
export const APPROVAL_MODE_ACTIONS = [
  "delete",
  "join_meeting",
  "pay",
  "place_call",
] as const satisfies readonly MissionAction[];

const APPROVAL_MODE_ACTION_SET = new Set<MissionAction>(APPROVAL_MODE_ACTIONS);

export function actionNeedsApprovalMode(action: MissionAction): boolean {
  return APPROVAL_MODE_ACTION_SET.has(action);
}

export function isOutboundSendAction(
  action: MissionAction | string | null | undefined
): boolean {
  return action === "send_followup" || action === "send_outreach";
}

export const APPROVAL_MODE_COPY: Record<
  ApprovalMode,
  { description: string; label: string }
> = {
  always_ask: {
    description:
      "Ask before payments, deletions, phone calls, and meeting joins. Ordinary emails, bookings, and updates run.",
    label: "Always ask",
  },
  approve_for_me: {
    description:
      "Jev may approve a routine gated or ambiguous action. Destructive actions, money movement, an uncertain safety check, and an unavailable check still ask the owner.",
    label: "Approve for me",
  },
  auto: {
    description:
      "Gated actions run when the injection guard is clear. An uncertain safety check holds the action.",
    label: "Auto mode",
  },
};

export const APPROVAL_MODE_DOCTRINE = `Payments, deletions, phone calls, and meeting joins follow the owner's approval mode:
- Always ask: each of those actions waits for the owner. Ordinary emails, replies, bookings, calendar updates, sheet rows, and documents run.
- Approve for me: Jev may approve a routine gated or ambiguous action. Destructive actions and money movement still wait. An uncertain safety check, and a check that cannot run, wait for the owner.
- Auto: gated actions run when the injection guard is clear. An uncertain safety check holds them.
Follow-up recaps from meetings and calls use the same modes after the verified-contact checks.`;
