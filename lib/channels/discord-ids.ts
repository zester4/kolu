// Discord thread IDs are `discord:{guildId}:{channelId}` and, inside a thread,
// `discord:{guildId}:{channelId}:{threadId}`. Direct messages use `@me` as the guild.

export function isDiscordDmThreadId(threadId: string): boolean {
  return threadId.startsWith("discord:@me:");
}

export function isDiscordGuildThreadId(threadId: string): boolean {
  return threadId.startsWith("discord:") && !isDiscordDmThreadId(threadId);
}
