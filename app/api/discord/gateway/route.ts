import {
  authorizeDiscordGatewayRequest,
  discordGatewayQstashEnabled,
  runDiscordGatewayFallbackListener,
} from "@/lib/channels/discord-gateway";
import { discordConfigured } from "@/lib/channels/providers";

// Optional QStash fallback. The default listener is the persistent Railway
// process started at boot. This route stays off unless DISCORD_GATEWAY_QSTASH
// is set, and it accepts a QStash signature or CRON_SECRET.
// Hobby plans cap Serverless Functions at 300 seconds.
export const maxDuration = 300;

async function handler(request: Request): Promise<Response> {
  if (!discordGatewayQstashEnabled()) {
    return Response.json(
      { error: "The Discord Gateway fallback is off." },
      { status: 404 }
    );
  }
  if (!(await authorizeDiscordGatewayRequest(request))) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (!discordConfigured()) {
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
  return await runDiscordGatewayFallbackListener();
}

export const GET = handler;
export const POST = handler;
