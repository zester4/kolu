// Limits on what the agent sends the owner on its own. Pure, so they can be tested.
// Quiet hours do not apply to the agent's own messages: the owner asked for that.

export const OWNER_NOTICES_PER_HOUR = 6;
// Telegram allows 4,096 characters per message. Notices that quote a draft are kept whole
// up to this cap, with headroom for the formatting the channel adds.
export const OWNER_NOTICE_MAX_CHARS = 3800;

export function withinNoticeLimit(noticesSentLastHour: number): boolean {
  return noticesSentLastHour < OWNER_NOTICES_PER_HOUR;
}

export function noticeText(raw: string): string {
  const text = raw.trim();
  if (!text) {
    throw new Error("A notice needs some text.");
  }
  if (text.length <= OWNER_NOTICE_MAX_CHARS) {
    return text;
  }
  // Cut only at a space or a line break, never inside a word or a bracketed placeholder.
  const sliced = text.slice(0, OWNER_NOTICE_MAX_CHARS);
  const breakAt = Math.max(sliced.lastIndexOf("\n"), sliced.lastIndexOf(" "));
  const safe = (breakAt > 0 ? sliced.slice(0, breakAt) : sliced).trim();
  return safe || sliced;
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
