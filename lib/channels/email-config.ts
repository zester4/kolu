// The sender the email channel uses, read from the environment. Pure, so it is tested.
//
// RESEND_CHANNEL_FROM_ADDRESS is either "bot@example.com" or "Yed <bot@example.com>".

export type EmailSender = { fromAddress: string; fromName?: string };

const ADDRESS = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

export function emailChannelFromName(
  sender: EmailSender,
  env: Record<string, string | undefined> = process.env
): string {
  return (
    env.RESEND_CHANNEL_FROM_NAME?.trim() ||
    sender.fromName ||
    env.CHANNEL_BOT_NAME?.trim() ||
    "Yed"
  );
}

export function emailChannelInboundAddress(
  sender: EmailSender,
  env: Record<string, string | undefined> = process.env
): string {
  const inbound = parseEmailSender(env.RESEND_CHANNEL_INBOUND_ADDRESS);
  return inbound?.fromAddress ?? sender.fromAddress;
}

export function parseEmailSender(
  raw: string | undefined | null
): EmailSender | null {
  const value = raw?.trim();
  if (!value) {
    return null;
  }
  const named = /^(.*?)\s*<([^<>]+)>$/.exec(value);
  if (named) {
    const fromAddress = named[2].trim();
    const fromName = named[1].trim().replace(/^"|"$/g, "");
    if (!ADDRESS.test(fromAddress)) {
      return null;
    }
    return fromName ? { fromAddress, fromName } : { fromAddress };
  }
  return ADDRESS.test(value) ? { fromAddress: value } : null;
}
