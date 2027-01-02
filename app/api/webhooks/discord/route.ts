import { after } from "next/server";

export const maxDuration = 300;

// Discord calls this route for HTTP Interactions and its signed PING. The Gateway
// listener (app/api/discord/gateway) also forwards regular messages and reactions
// here, authenticated by the bot token. The bot module loads lazily so a missing
// setting is a clear 503 with a log line, not a crash on import.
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
