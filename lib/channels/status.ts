import "server-only";

import {
  emailChannelInboundAddress,
  parseEmailSender,
} from "@/lib/channels/email-config";
import { readEmailLastInbound } from "@/lib/channels/email-webhook";
import {
  discordConfigured,
  emailConfigured,
  normalizeIMessageNumber,
  photonConfigured,
  whatsappConfigured,
} from "@/lib/channels/providers";
import { telegramWebhookNeedsRepair } from "@/lib/channels/telegram-updates";
import {
  getPublicAppOrigin,
  registerTelegramWebhook,
} from "@/lib/channels/telegram-webhook";

// Live connection checks for the Settings → Channels page. Each check asks the
// provider directly, so the page reflects what Telegram and Slack will really
// deliver to, not just whether environment variables are present.

const TELEGRAM_API = "https://api.telegram.org";
const CHECK_TIMEOUT_MS = 5000;

export type TelegramStatus = {
  configured: boolean;
  bot: string | null;
  expectedUrl: string | null;
  webhookUrl: string | null;
  webhookMatches: boolean;
  pendingUpdates: number;
  lastError: string | null;
  lastErrorAt: string | null;
  error: string | null;
};

export type SlackStatus = {
  configured: boolean;
  bot: string | null;
  workspace: string | null;
  expectedUrl: string | null;
  error: string | null;
};

export type PhotonStatus = {
  configured: boolean;
  // The number people text to start a conversation. It comes from Photon's
  // dashboard, so the operator sets it once in the environment.
  number: string | null;
  // Why iMessage is not ready. Logged for operators; the Channels page only says
  // that iMessage is not set up yet.
  error: string | null;
};

export type WhatsAppStatus = {
  configured: boolean;
  // The business number people message to start linking. Set by the operator.
  number: string | null;
  error: string | null;
};

export function getWhatsAppStatus(redisReady: boolean): WhatsAppStatus {
  const configured = whatsappConfigured();
  const number = normalizeIMessageNumber(process.env.WHATSAPP_BUSINESS_NUMBER);
  const base = { configured, number };
  if (!configured) {
    return { ...base, error: "The WhatsApp Business credentials are missing." };
  }
  if (!redisReady) {
    return { ...base, error: "REDIS_URL is missing, so the bot cannot run." };
  }
  if (!number) {
    return {
      ...base,
      error:
        "WHATSAPP_BUSINESS_NUMBER is missing, so users have no number to message.",
    };
  }
  return { ...base, error: null };
}

export type DiscordStatus = {
  configured: boolean;
  // The bot's name on Discord, from its application ID. Null until the check runs.
  bot: string | null;
  // The Interactions Endpoint URL to paste into the Discord Developer Portal.
  expectedUrl: string | null;
  error: string | null;
};

// Discord's bot token check. Discord exposes no webhook status to read back, so this
// confirms the token works and names the bot. Regular messages arrive through the
// Gateway listener on Railway.
export async function getDiscordStatus(
  redisReady: boolean
): Promise<DiscordStatus> {
  const token = process.env.DISCORD_BOT_TOKEN;
  const origin = getPublicAppOrigin();
  const expectedUrl = origin ? `${origin}/api/webhooks/discord` : null;
  const base: DiscordStatus = {
    bot: null,
    configured: discordConfigured(),
    error: null,
    expectedUrl,
  };
  if (!base.configured) {
    return {
      ...base,
      error:
        "DISCORD_BOT_TOKEN, DISCORD_PUBLIC_KEY or DISCORD_APPLICATION_ID is missing.",
    };
  }
  if (!redisReady) {
    return { ...base, error: "REDIS_URL is missing, so the bot cannot run." };
  }
  if (!expectedUrl) {
    return {
      ...base,
      error:
        "PUBLIC_API_BASE_URL is missing, so the Interactions URL is unknown.",
    };
  }

  try {
    const response = await fetch("https://discord.com/api/v10/users/@me", {
      cache: "no-store",
      headers: { authorization: `Bot ${token}` },
      signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
    });
    const body = (await response.json().catch(() => null)) as {
      username?: string;
      message?: string;
    } | null;
    if (!response.ok) {
      return {
        ...base,
        error: `Discord rejected the bot token: ${body?.message ?? response.status}`,
      };
    }
    return { ...base, bot: body?.username ? `@${body.username}` : null };
  } catch {
    return {
      ...base,
      error: "Could not reach Discord right now. Refresh in a moment.",
    };
  }
}

export type EmailStatus = {
  configured: boolean;
  // The address people email to start linking. Set from RESEND_CHANNEL_FROM_ADDRESS.
  address: string | null;
  domain: string | null;
  lastInboundAt: string | null;
  webhookSecretSet: boolean;
  error: string | null;
};

export async function getEmailStatus(
  redisReady: boolean
): Promise<EmailStatus> {
  const configured = emailConfigured();
  const sender = parseEmailSender(process.env.RESEND_CHANNEL_FROM_ADDRESS);
  const address = sender ? emailChannelInboundAddress(sender) : null;
  const domain = address?.split("@").at(1) ?? null;
  const webhookSecretSet = Boolean(process.env.RESEND_WEBHOOK_SECRET);
  const lastInboundAt = redisReady ? await readEmailLastInbound() : null;
  const base = {
    address,
    configured,
    domain,
    lastInboundAt,
    webhookSecretSet,
  };
  if (!configured) {
    return {
      ...base,
      error:
        "RESEND_API_KEY, RESEND_WEBHOOK_SECRET or RESEND_CHANNEL_FROM_ADDRESS is missing.",
    };
  }
  if (!address) {
    return {
      ...base,
      error: "RESEND_CHANNEL_FROM_ADDRESS is not a valid email address.",
    };
  }
  if (!redisReady) {
    return { ...base, error: "REDIS_URL is missing, so the bot cannot run." };
  }
  return { ...base, error: null };
}

export type ChannelStatus = {
  redisReady: boolean;
  telegram: TelegramStatus;
  slack: SlackStatus;
  imessage: PhotonStatus;
  whatsapp: WhatsAppStatus;
  discord: DiscordStatus;
  email: EmailStatus;
};

// Photon is configured by environment only: it has no public health check to
// call, so this reports what the deployment has.
export function getPhotonStatus(redisReady: boolean): PhotonStatus {
  const configured = photonConfigured();
  const rawNumber = process.env.PHOTON_IMESSAGE_NUMBER;
  const number = normalizeIMessageNumber(rawNumber);
  const base = { configured, number };
  if (!configured) {
    return {
      ...base,
      error: "PHOTON_PROJECT_ID and PHOTON_API_KEY are missing.",
    };
  }
  if (!redisReady) {
    return { ...base, error: "REDIS_URL is missing, so the bot cannot run." };
  }
  if (!process.env.PHOTON_WEBHOOK_SECRET) {
    return {
      ...base,
      error:
        "PHOTON_WEBHOOK_SECRET is missing, so messages cannot be verified.",
    };
  }
  if (!getPublicAppOrigin()) {
    return {
      ...base,
      error:
        "PUBLIC_API_BASE_URL is missing, so Photon has no webhook address.",
    };
  }
  if (!number) {
    return {
      ...base,
      error: rawNumber?.trim()
        ? "PHOTON_IMESSAGE_NUMBER is not a full number. Use the form +15551234567."
        : "PHOTON_IMESSAGE_NUMBER is missing, so users have no number to text.",
    };
  }
  return { ...base, error: null };
}

async function getTelegramStatus(redisReady: boolean): Promise<TelegramStatus> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET_TOKEN;
  const origin = getPublicAppOrigin();
  const expectedUrl = origin ? `${origin}/api/webhooks/telegram` : null;
  const base: TelegramStatus = {
    bot: null,
    configured: Boolean(token && secret),
    error: null,
    expectedUrl,
    lastError: null,
    lastErrorAt: null,
    pendingUpdates: 0,
    webhookMatches: false,
    webhookUrl: null,
  };
  if (!(token && secret)) {
    return {
      ...base,
      error: "TELEGRAM_BOT_TOKEN or TELEGRAM_WEBHOOK_SECRET_TOKEN is missing.",
    };
  }
  if (!redisReady) {
    return { ...base, error: "REDIS_URL is missing, so the bot cannot run." };
  }

  try {
    const [meResponse, hookResponse] = await Promise.all([
      fetch(`${TELEGRAM_API}/bot${token}/getMe`, {
        cache: "no-store",
        signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
      }),
      fetch(`${TELEGRAM_API}/bot${token}/getWebhookInfo`, {
        cache: "no-store",
        signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
      }),
    ]);
    const me = (await meResponse.json().catch(() => null)) as {
      ok?: boolean;
      result?: { username?: string };
      description?: string;
    } | null;
    const hook = (await hookResponse.json().catch(() => null)) as {
      ok?: boolean;
      description?: string;
      result?: {
        url?: string;
        allowed_updates?: string[];
        pending_update_count?: number;
        last_error_date?: number;
        last_error_message?: string;
      };
    } | null;

    if (!(me?.ok && me.result)) {
      return {
        ...base,
        error: `Telegram rejected the bot token: ${me?.description ?? meResponse.status}`,
      };
    }
    const webhookUrl = hook?.result?.url || null;
    const matches = Boolean(webhookUrl && webhookUrl === expectedUrl);
    const needsRepair = telegramWebhookNeedsRepair({
      allowedUpdates: hook?.result?.allowed_updates,
      expectedUrl,
      webhookUrl,
    });
    if (needsRepair && expectedUrl) {
      // The webhook is a deployment setting, not a user choice. Setting it again
      // is idempotent, so it is safe to do whenever the URL or allowed updates differ.
      const repaired = await registerTelegramWebhook();
      if (repaired.ok) {
        return {
          ...base,
          bot: me.result.username ? `@${me.result.username}` : null,
          webhookMatches: true,
          webhookUrl: repaired.url,
        };
      }
    }
    return {
      ...base,
      bot: me.result.username ? `@${me.result.username}` : null,
      lastError: hook?.result?.last_error_message ?? null,
      lastErrorAt: hook?.result?.last_error_date
        ? new Date(hook.result.last_error_date * 1000).toISOString()
        : null,
      pendingUpdates: hook?.result?.pending_update_count ?? 0,
      webhookMatches: matches,
      webhookUrl,
    };
  } catch {
    return {
      ...base,
      error: "Could not reach Telegram right now. Refresh in a moment.",
    };
  }
}

async function getSlackStatus(redisReady: boolean): Promise<SlackStatus> {
  const token = process.env.SLACK_BOT_TOKEN;
  const signingSecret = process.env.SLACK_SIGNING_SECRET;
  const origin = getPublicAppOrigin();
  const expectedUrl = origin ? `${origin}/api/webhooks/slack` : null;
  const base: SlackStatus = {
    bot: null,
    configured: Boolean(token && signingSecret),
    error: null,
    expectedUrl,
    workspace: null,
  };
  if (!(token && signingSecret)) {
    return {
      ...base,
      error: "SLACK_BOT_TOKEN or SLACK_SIGNING_SECRET is missing.",
    };
  }
  if (!redisReady) {
    return { ...base, error: "REDIS_URL is missing, so the bot cannot run." };
  }

  try {
    const response = await fetch("https://slack.com/api/auth.test", {
      cache: "no-store",
      headers: { authorization: `Bearer ${token}` },
      method: "POST",
      signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
    });
    const body = (await response.json().catch(() => null)) as {
      ok?: boolean;
      error?: string;
      team?: string;
      user?: string;
    } | null;
    if (!body?.ok) {
      return {
        ...base,
        error: `Slack rejected the bot token: ${body?.error ?? response.status}`,
      };
    }
    return {
      ...base,
      bot: body.user ? `@${body.user}` : null,
      workspace: body.team ?? null,
    };
  } catch {
    return {
      ...base,
      error: "Could not reach Slack right now. Refresh in a moment.",
    };
  }
}

export async function getChannelStatus(): Promise<ChannelStatus> {
  const redisReady = Boolean(process.env.REDIS_URL);
  const [telegram, slack, discord] = await Promise.all([
    getTelegramStatus(redisReady),
    getSlackStatus(redisReady),
    getDiscordStatus(redisReady),
  ]);
  const imessage = getPhotonStatus(redisReady);
  const whatsapp = getWhatsAppStatus(redisReady);
  const email = await getEmailStatus(redisReady);
  return { discord, email, imessage, redisReady, slack, telegram, whatsapp };
}
