// Overlapping Gateway listeners and reconnects can forward the same Discord
// message twice. Claim the snowflake before the webhook handler runs.

export const DISCORD_MESSAGE_DEDUPE_TTL_MS = 24 * 60 * 60 * 1000;

export type DiscordDedupeStore = {
  claim: (messageId: string, ttlMs: number) => Promise<boolean>;
};

export function discordMessageDedupeKey(messageId: string): string {
  return `yed:discord:message:${messageId}`;
}

export function createMemoryDiscordDedupeStore(
  now: () => number = Date.now
): DiscordDedupeStore {
  const seen = new Map<string, number>();
  return {
    claim(messageId, ttlMs) {
      const t = now();
      for (const [id, expires] of seen) {
        if (expires <= t) {
          seen.delete(id);
        }
      }
      if ((seen.get(messageId) ?? 0) > t) {
        return Promise.resolve(false);
      }
      seen.set(messageId, t + ttlMs);
      return Promise.resolve(true);
    },
  };
}

export function forwardedDiscordMessageId(body: unknown): string | null {
  if (!body || typeof body !== "object") {
    return null;
  }
  const event = body as { data?: { id?: unknown }; type?: unknown };
  if (event.type !== "GATEWAY_MESSAGE_CREATE") {
    return null;
  }
  return typeof event.data?.id === "string" && event.data.id
    ? event.data.id
    : null;
}
