// Updates the Telegram webhook must receive. callback_query delivers Approve
// and Decline presses. message_reaction delivers thumbs-up feedback.

export const TELEGRAM_ALLOWED_UPDATES = [
  "message",
  "callback_query",
  "message_reaction",
] as const;

export function telegramWebhookNeedsRepair(input: {
  allowedUpdates?: readonly string[] | null;
  expectedUrl: string | null;
  webhookUrl: string | null;
}): boolean {
  if (!input.expectedUrl) {
    return false;
  }
  if (input.webhookUrl !== input.expectedUrl) {
    return true;
  }
  const allowed = new Set(input.allowedUpdates ?? []);
  return TELEGRAM_ALLOWED_UPDATES.some((update) => !allowed.has(update));
}
