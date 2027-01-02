import { after } from "next/server";
import { DISCORD_LISTENER_MS } from "@/lib/channels/discord-gateway";
import { verifyQStashAppRouter } from "@/lib/qstash/verify";

// Called by QStash on DISCORD_GATEWAY_CRON. Holds the Discord Gateway connection
// for DISCORD_LISTENER_MS and forwards each event to the Discord webhook route.
// verifyQStashAppRouter rejects any call whose QStash signature does not match.
export const maxDuration = 800;

async function handler(): Promise<Response> {
  if (
    !(
      process.env.DISCORD_BOT_TOKEN &&
      process.env.DISCORD_PUBLIC_KEY &&
      process.env.DISCORD_APPLICATION_ID
    )
  ) {
    return Response.json(
      { error: "Discord bot credentials are not configured." },
      { status: 503 }
    );
  }
  if (!process.env.REDIS_URL) {
    return Response.json(
      { error: "REDIS_URL is not set on this deployment." },
      { status: 503 }
    );
  }
  const { discordGatewayTarget } = await import(
    "@/lib/channels/discord-gateway"
  );
  const target = discordGatewayTarget();
  if (!target) {
    return Response.json(
      { error: "No public origin is configured for the Discord gateway." },
      { status: 503 }
    );
  }
  const { channelBot } = await import("@/lib/channels/bot");
  await channelBot.initialize();
  const discord = channelBot.getAdapter("discord");
  if (!discord) {
    return Response.json(
      { error: "Discord is not configured on this deployment." },
      { status: 503 }
    );
  }
  console.info("[discord-gateway] listener started", {
    durationMs: DISCORD_LISTENER_MS,
  });
  return await discord.startGatewayListener(
    { waitUntil: (task) => after(() => task) },
    DISCORD_LISTENER_MS,
    undefined,
    target.webhookUrl
  );
}

export const POST = verifyQStashAppRouter(handler);
