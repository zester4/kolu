import { after } from "next/server";
import {
  claimForwardedDiscordMessage,
  discordGatewayTokenMatches,
  discordWebhookAck,
} from "@/lib/channels/discord-webhook";

export const maxDuration = 300;

// Discord calls this route for HTTP Interactions and its signed PING. The
// Railway Gateway listener forwards regular messages and reactions here with
// the bot token in x-discord-gateway-token. Duplicate message ids are dropped
// so overlapping listeners or reconnects never double-reply.
export async function POST(request: Request): Promise<Response> {
  if (
    !(
      process.env.DISCORD_BOT_TOKEN &&
      process.env.DISCORD_PUBLIC_KEY &&
      process.env.DISCORD_APPLICATION_ID
    )
  ) {
    console.error("[discord-webhook] credentials missing", {
      missing:
        "DISCORD_BOT_TOKEN, DISCORD_PUBLIC_KEY or DISCORD_APPLICATION_ID",
    });
    return Response.json(
      { error: "Discord bot credentials are not configured." },
      { status: 503 }
    );
  }
  if (!process.env.REDIS_URL) {
    console.error(
      "[discord-webhook] REDIS_URL is missing; event not processed"
    );
    return Response.json(
      { error: "REDIS_URL is not set on this deployment." },
      { status: 503 }
    );
  }

  const gatewayToken = request.headers.get("x-discord-gateway-token");
  if (gatewayToken) {
    if (
      !discordGatewayTokenMatches(gatewayToken, process.env.DISCORD_BOT_TOKEN)
    ) {
      console.error("[discord-webhook] forwarded event token rejected");
      return new Response("Invalid gateway token", { status: 401 });
    }
    const bodyText = await request.clone().text();
    const { createRedisDiscordDedupeStore } = await import(
      "@/lib/channels/discord-redis"
    );
    const claim = await claimForwardedDiscordMessage(
      bodyText,
      createRedisDiscordDedupeStore()
    );
    if (claim === "duplicate") {
      console.info("[discord-webhook] duplicate message dropped");
      return discordWebhookAck();
    }
  }

  const { channelBot } = await import("@/lib/channels/bot");
  const handle = channelBot.webhooks.discord;
  if (!handle) {
    console.error("[discord-webhook] adapter is not running");
    return Response.json(
      { error: "Discord is not configured on this deployment." },
      { status: 503 }
    );
  }
  console.info("[discord-webhook] event received");
  return await handle(request, {
    waitUntil: (task) => after(() => task),
  });
}
