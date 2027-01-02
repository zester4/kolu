import "server-only";

import { Client } from "@upstash/qstash";
import {
  canRegisterQstashSchedules,
  qstashCallbackOrigin,
} from "@/lib/qstash/origin";
import { reconcilePathSchedule } from "@/lib/qstash/schedules";

// Discord sends regular messages and reactions only over a persistent Gateway
// WebSocket, which a serverless function cannot hold open. QStash calls the
// gateway route on this cadence; each call listens for DISCORD_LISTENER_MS and
// forwards what it hears to the Discord webhook route. The cadence is shorter than
// the listener window so consecutive listeners overlap and no message falls in a gap.
export const DISCORD_GATEWAY_PATH = "/api/discord/gateway";
export const DISCORD_WEBHOOK_PATH = "/api/webhooks/discord";
export const DISCORD_GATEWAY_CRON = "*/9 * * * *";
export const DISCORD_LISTENER_MS = 600_000;

export function discordGatewayTarget(): {
  gatewayUrl: string;
  webhookUrl: string;
} | null {
  const origin = qstashCallbackOrigin();
  if (!origin) {
    return null;
  }
  return {
    gatewayUrl: `${origin}${DISCORD_GATEWAY_PATH}`,
    webhookUrl: `${origin}${DISCORD_WEBHOOK_PATH}`,
  };
}

// Registers the QStash schedule that keeps the Gateway listener running. Preview
// deploys do not rewrite production schedules.
export async function ensureDiscordGatewaySchedule(): Promise<
  { created: boolean; scheduleId: string } | { skipped: string }
> {
  const token = process.env.QSTASH_TOKEN;
  if (!token) {
    throw new Error("QSTASH_TOKEN is not configured");
  }
  if (!canRegisterQstashSchedules()) {
    return { skipped: "preview deploys do not register QStash schedules" };
  }
  const target = discordGatewayTarget();
  if (!target) {
    throw new Error("No public origin is configured for the Discord gateway");
  }
  return await reconcilePathSchedule({
    client: new Client({ token }),
    cron: DISCORD_GATEWAY_CRON,
    destination: target.gatewayUrl,
    requireCronMatch: true,
  });
}
