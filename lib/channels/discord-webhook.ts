import { timingSafeEqual } from "node:crypto";
import {
  DISCORD_MESSAGE_DEDUPE_TTL_MS,
  type DiscordDedupeStore,
  forwardedDiscordMessageId,
} from "@/lib/channels/discord-dedupe";

export function discordGatewayTokenMatches(
  provided: string | null,
  expected: string | undefined
): boolean {
  if (!(provided && expected)) {
    return false;
  }
  const left = Buffer.from(provided);
  const right = Buffer.from(expected);
  if (left.length !== right.length) {
    return false;
  }
  return timingSafeEqual(left, right);
}

export async function claimForwardedDiscordMessage(
  bodyText: string,
  store: DiscordDedupeStore
): Promise<"claimed" | "duplicate" | "not-message"> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(bodyText) as unknown;
  } catch {
    return "not-message";
  }
  const messageId = forwardedDiscordMessageId(parsed);
  if (!messageId) {
    return "not-message";
  }
  const claimed = await store.claim(messageId, DISCORD_MESSAGE_DEDUPE_TTL_MS);
  return claimed ? "claimed" : "duplicate";
}

export function discordWebhookAck(): Response {
  return Response.json({ ok: true });
}
