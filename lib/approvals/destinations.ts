import {
  type ApprovalOrigin,
  originNeedsPrivateDelivery,
} from "@/lib/approvals/origin";

export type ApprovalDestination = {
  destination: string;
  kind: "channel" | "web";
  provider?: string;
  threadId?: string;
};

export type PreferredChannel = {
  provider?: string | null;
  threadId: string;
} | null;

// Origin thread first, then the preferred update channel when it is a different
// private conversation. Meetings, calls, and groups skip the live thread.
export function approvalDestinations(input: {
  origin: ApprovalOrigin | null;
  preferred: PreferredChannel;
}): ApprovalDestination[] {
  const destinations: ApprovalDestination[] = [];
  const seen = new Set<string>();
  const add = (destination: ApprovalDestination) => {
    if (seen.has(destination.destination)) {
      return;
    }
    seen.add(destination.destination);
    destinations.push(destination);
  };

  const { origin } = input;
  const originIsPrivateChannel =
    origin?.threadId && origin.provider && !originNeedsPrivateDelivery(origin);

  if (originIsPrivateChannel && origin.threadId) {
    add({
      destination: origin.threadId,
      kind: "channel",
      provider: origin.provider,
      threadId: origin.threadId,
    });
  }

  if (
    input.preferred?.threadId &&
    !(
      input.preferred.threadId.startsWith("discord:") &&
      !input.preferred.threadId.startsWith("discord:@me:")
    )
  ) {
    add({
      destination: input.preferred.threadId,
      kind: "channel",
      provider: input.preferred.provider ?? undefined,
      threadId: input.preferred.threadId,
    });
  }

  if (destinations.length === 0) {
    add({
      destination: origin?.chatId ? `web:${origin.chatId}` : "web",
      kind: "web",
    });
  }

  return destinations;
}

export function deliveryWherePosted(
  destinations: ApprovalDestination[]
): string {
  const channel = destinations.find((item) => item.kind === "channel");
  if (!channel) {
    return "the web chat";
  }
  if (channel.provider === "telegram") {
    return "Telegram";
  }
  if (channel.provider === "slack") {
    return "Slack";
  }
  if (channel.provider === "whatsapp") {
    return "WhatsApp";
  }
  if (channel.provider === "imessage") {
    return "iMessage";
  }
  if (channel.provider === "email") {
    return "email";
  }
  if (channel.provider === "discord") {
    return "Discord";
  }
  return "your channel";
}
