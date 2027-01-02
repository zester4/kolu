// The messaging channels Yed can link. Pure, so the database schema, the bot,
// and the Settings page all read the same list.
export const CHANNEL_PROVIDERS = [
  "slack",
  "telegram",
  "imessage",
  "whatsapp",
  "discord",
  "email",
] as const;

export type ChannelProvider = (typeof CHANNEL_PROVIDERS)[number];

// Chat SDK thread IDs start with the adapter's name. Photon is the adapter for
// iMessage, SMS, WhatsApp, and email, but Yed links only the iMessage channel.
const THREAD_PREFIX_PROVIDERS: Record<string, ChannelProvider> = {
  discord: "discord",
  photon: "imessage",
  // The Resend adapter: email threads start with "resend:".
  resend: "email",
  slack: "slack",
  telegram: "telegram",
  whatsapp: "whatsapp",
};

export function providerForThreadId(threadId: string): ChannelProvider | null {
  const prefix = threadId.split(":", 1)[0] ?? "";
  return THREAD_PREFIX_PROVIDERS[prefix] ?? null;
}

type Env = Record<string, string | undefined>;

// Each adapter fails at import when its credentials are missing. The bot leaves
// an unconfigured adapter out so the build and the other channels still start.
export function photonConfigured(env: Env = process.env): boolean {
  return Boolean(env.PHOTON_PROJECT_ID && env.PHOTON_API_KEY);
}

export function slackConfigured(env: Env = process.env): boolean {
  return Boolean(env.SLACK_SIGNING_SECRET);
}

export function telegramConfigured(env: Env = process.env): boolean {
  return Boolean(env.TELEGRAM_BOT_TOKEN);
}

// The Discord adapter verifies interactions with the application's public key and
// calls the API with the bot token. Its application ID is needed for both.
export function discordConfigured(env: Env = process.env): boolean {
  return Boolean(
    env.DISCORD_BOT_TOKEN &&
      env.DISCORD_PUBLIC_KEY &&
      env.DISCORD_APPLICATION_ID
  );
}

// The number people text to reach the iMessage channel. Photon shows it in full,
// but it is often pasted with spaces, dashes or brackets. Returns the number in
// the form users type, or null when the value is not a complete number.
export function normalizeIMessageNumber(
  raw: string | undefined | null
): string | null {
  if (!raw) {
    return null;
  }
  const compact = raw.trim().replace(/[\s\-().]/g, "");
  return /^\+[1-9]\d{6,14}$/.test(compact) ? compact : null;
}

// WhatsApp Business Cloud needs its access token, app secret, phone number ID and
// verify token. The adapter reads them from the environment itself.
export function whatsappConfigured(
  env: Record<string, string | undefined> = process.env
): boolean {
  return Boolean(
    env.WHATSAPP_ACCESS_TOKEN &&
      env.WHATSAPP_APP_SECRET &&
      env.WHATSAPP_PHONE_NUMBER_ID &&
      env.WHATSAPP_VERIFY_TOKEN
  );
}

// Email goes through the Resend adapter. It needs the Resend API key the app already uses, the secret that
// signs inbound webhooks, and the address the bot sends from. The adapter reads the key itself.
export function emailConfigured(env: Env = process.env): boolean {
  return Boolean(
    env.RESEND_API_KEY &&
      env.RESEND_WEBHOOK_SECRET &&
      env.RESEND_CHANNEL_FROM_ADDRESS
  );
}

export function emailChannelReady(env: Env = process.env): boolean {
  if (!emailConfigured(env)) {
    return false;
  }
  const raw = env.RESEND_CHANNEL_FROM_ADDRESS?.trim() ?? "";
  return raw.includes("@");
}
