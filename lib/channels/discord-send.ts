import "server-only";

import { noticeParts } from "@/lib/owner/notice-rules";

// Discord rejects a message over 2,000 characters. The adapter would cut a longer
// one to "..." itself, so Yed splits it first. Parts stay under 1,900 characters so
// the split never lands exactly at the limit.
export const DISCORD_TEXT_PART_CHARS = 1900;

// Splits plain message text into Discord-sized parts, in order, at paragraph,
// line or word boundaries. A short message is returned as one part.
export function splitDiscordText(text: string): string[] {
  return noticeParts(text, DISCORD_TEXT_PART_CHARS);
}
