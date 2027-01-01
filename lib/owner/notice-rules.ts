// Limits on what the agent sends the owner on its own. Pure, so they can be tested.
// Quiet hours do not apply to the agent's own messages: the owner asked for that.

export const OWNER_NOTICES_PER_HOUR = 6;
// Telegram allows 4,096 characters per message. A longer notice is sent as several
// messages, each at most this long, so a draft is never cut short.
export const OWNER_NOTICE_PART_CHARS = 3800;
// Kept for the follow-up digest, which is built to fit in one message.
export const OWNER_NOTICE_MAX_CHARS = OWNER_NOTICE_PART_CHARS;

export function withinNoticeLimit(noticesSentLastHour: number): boolean {
  return noticesSentLastHour < OWNER_NOTICES_PER_HOUR;
}

// The full notice text, trimmed. Nothing is cut here: the channel sends long text in parts.
export function noticeText(raw: string): string {
  const text = raw.trim();
  if (!text) {
    throw new Error("A notice needs some text.");
  }
  return text;
}

// Splits a notice into parts of at most OWNER_NOTICE_PART_CHARS, in order, so that joining
// them with their spacing restores the whole text. A part ends at a paragraph break, a line
// break or a space, never inside a word or inside a bracketed placeholder. Only a single
// token longer than a whole part is cut inside it.
export function noticeParts(
  raw: string,
  limit = OWNER_NOTICE_PART_CHARS
): string[] {
  let rest = noticeText(raw);
  const parts: string[] = [];
  while (rest.length > limit) {
    const window = rest.slice(0, limit);
    // Never end a part inside an open "[...]" placeholder: cut before its "[".
    const openAt = window.lastIndexOf("[");
    const closed = openAt === -1 || window.indexOf("]", openAt) !== -1;
    const safeWindow = closed ? window : window.slice(0, openAt);
    // Prefer the latest paragraph break, then a line break, then a space. A weaker break is
    // used only when the stronger one is in the first half of the window.
    const half = safeWindow.length / 2;
    const paragraphAt = safeWindow.lastIndexOf("\n\n");
    const lineAt = safeWindow.lastIndexOf("\n");
    const spaceAt = safeWindow.lastIndexOf(" ");
    let breakAt = spaceAt;
    if (lineAt > half) {
      breakAt = lineAt;
    }
    if (paragraphAt > half) {
      breakAt = paragraphAt;
    }
    // A single token longer than a part is hard-split at the limit. Never drop it.
    const cut =
      breakAt > 0 ? breakAt : safeWindow.length > 0 ? safeWindow.length : limit;
    const part = rest.slice(0, cut).trimEnd();
    if (!part) {
      parts.push(rest.slice(0, limit));
      rest = rest.slice(limit);
      continue;
    }
    parts.push(part);
    rest = rest.slice(cut).trimStart();
  }
  if (rest.length > 0) {
    parts.push(rest);
  }
  return parts;
}

export const NOTICE_DEDUPE_KEY_MAX_CHARS = 200;

// Stable key for one owner notice. Empty keys are refused so a missing
// item id cannot collapse unrelated notices onto the same row.
export function noticeDedupeKey(raw: string): string {
  const key = raw.trim();
  if (!key) {
    throw new Error("A notice dedupe key needs some text.");
  }
  return key.slice(0, NOTICE_DEDUPE_KEY_MAX_CHARS);
}

export function checkInNoticeKey(slot: Date): string {
  return noticeDedupeKey(`check-in:${slot.toISOString()}`);
}

export function weeklyNoticeKey(week: string): string {
  return noticeDedupeKey(`weekly:${week}`);
}

export function followupDigestNoticeKey(followupKey: string): string {
  return noticeDedupeKey(`followup-digest:${followupKey}`);
}

export function followupReplyNoticeKey(input: {
  contactId: string;
  followupKeys: string[];
}): string {
  const keys = [...input.followupKeys].sort().join(",");
  return noticeDedupeKey(`followup-reply:${input.contactId}:${keys}`);
}

export function approvalReminderNoticeKey(approvalId: string): string {
  return noticeDedupeKey(`approval-remind:${approvalId}`);
}
