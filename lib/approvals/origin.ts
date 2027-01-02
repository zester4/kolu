// Where an approval was requested, and where its card was delivered.
// Pure types and helpers so tests do not need a database.

export const APPROVAL_SURFACES = [
  "web",
  "telegram",
  "slack",
  "whatsapp",
  "imessage",
  "email",
  "discord",
  "meeting",
  "call",
  "mission",
  "event",
  "recipe",
  "followup",
] as const;

export type ApprovalSurface = (typeof APPROVAL_SURFACES)[number];

export type ApprovalOrigin = {
  callId?: string;
  chatId?: string;
  group?: boolean;
  meetingId?: string;
  missionId?: string;
  provider?: string;
  surface: ApprovalSurface;
  threadId?: string;
};

export type ApprovalDeliveryStatus = "failed" | "pending" | "sent" | "updated";

export type ApprovalDelivery = {
  destination: string;
  error?: string;
  messageId?: string;
  provider?: string;
  status: ApprovalDeliveryStatus;
  threadId?: string;
};

const SURFACE_SET = new Set<string>(APPROVAL_SURFACES);

export function isApprovalSurface(value: unknown): value is ApprovalSurface {
  return typeof value === "string" && SURFACE_SET.has(value);
}

export function parseApprovalOrigin(value: unknown): ApprovalOrigin | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const record = value as Record<string, unknown>;
  if (!isApprovalSurface(record.surface)) {
    return null;
  }
  const origin: ApprovalOrigin = { surface: record.surface };
  if (typeof record.chatId === "string" && record.chatId) {
    origin.chatId = record.chatId;
  }
  if (typeof record.provider === "string" && record.provider) {
    origin.provider = record.provider;
  }
  if (typeof record.threadId === "string" && record.threadId) {
    origin.threadId = record.threadId;
  }
  if (typeof record.meetingId === "string" && record.meetingId) {
    origin.meetingId = record.meetingId;
  }
  if (typeof record.callId === "string" && record.callId) {
    origin.callId = record.callId;
  }
  if (typeof record.missionId === "string" && record.missionId) {
    origin.missionId = record.missionId;
  }
  if (record.group === true) {
    origin.group = true;
  }
  return origin;
}

export function parseApprovalDeliveries(value: unknown): ApprovalDelivery[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const deliveries: ApprovalDelivery[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const record = item as Record<string, unknown>;
    if (typeof record.destination !== "string" || !record.destination) {
      continue;
    }
    const { status } = record;
    if (
      status !== "failed" &&
      status !== "pending" &&
      status !== "sent" &&
      status !== "updated"
    ) {
      continue;
    }
    const delivery: ApprovalDelivery = {
      destination: record.destination,
      status,
    };
    if (typeof record.messageId === "string") {
      delivery.messageId = record.messageId;
    }
    if (typeof record.provider === "string") {
      delivery.provider = record.provider;
    }
    if (typeof record.threadId === "string") {
      delivery.threadId = record.threadId;
    }
    if (typeof record.error === "string") {
      delivery.error = record.error;
    }
    deliveries.push(delivery);
  }
  return deliveries;
}

// Meetings, calls, and group threads never receive the approval details.
export function originNeedsPrivateDelivery(
  origin: ApprovalOrigin | null
): boolean {
  if (!origin) {
    return false;
  }
  if (
    origin.threadId?.startsWith("discord:") &&
    !origin.threadId.startsWith("discord:@me:")
  ) {
    return true;
  }
  return (
    origin.surface === "meeting" ||
    origin.surface === "call" ||
    origin.group === true
  );
}

export function originLabel(origin: ApprovalOrigin | null): string {
  if (!origin) {
    return "Unknown";
  }
  if (origin.surface === "web") {
    return "Web chat";
  }
  if (origin.surface === "telegram") {
    return origin.group ? "Telegram group" : "Telegram";
  }
  if (origin.surface === "slack") {
    return origin.group ? "Slack channel" : "Slack";
  }
  if (origin.surface === "whatsapp") {
    return "WhatsApp";
  }
  if (origin.surface === "imessage") {
    return "iMessage";
  }
  if (origin.surface === "email") {
    return "Email";
  }
  if (origin.surface === "discord") {
    return origin.group ? "Discord server" : "Discord";
  }
  if (origin.surface === "meeting") {
    return "Meeting";
  }
  if (origin.surface === "call") {
    return "Call";
  }
  if (origin.surface === "mission") {
    return "Mission";
  }
  if (origin.surface === "event") {
    return "Event";
  }
  if (origin.surface === "recipe") {
    return "Recipe";
  }
  return "Follow-up";
}

export function originFromChatContext(input: {
  channel?: boolean;
  chatId: string;
  group?: boolean;
  provider?: string | null;
  threadId?: string | null;
}): ApprovalOrigin {
  if (input.channel && input.provider) {
    const surface = isApprovalSurface(input.provider) ? input.provider : "web";
    return {
      chatId: input.chatId,
      ...(input.group === true ? { group: true } : {}),
      provider: input.provider,
      surface,
      threadId: input.threadId ?? undefined,
    };
  }
  return { chatId: input.chatId, surface: "web" };
}
