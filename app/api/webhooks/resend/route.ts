import { after } from "next/server";

export const maxDuration = 300;

// Inbound email from Resend. The bot is loaded lazily, as for Telegram, so a missing setting is a clear 503
// with a log line rather than a crash on import. Resend signs each webhook (Svix); the adapter checks it.
export async function POST(request: Request): Promise<Response> {
  if (!process.env.RESEND_API_KEY || !process.env.RESEND_WEBHOOK_SECRET) {
    console.error("[resend-webhook] credentials missing", {
      missing: "RESEND_API_KEY or RESEND_WEBHOOK_SECRET",
    });
    return Response.json(
      { error: "Email channel credentials are not configured." },
      { status: 503 }
    );
  }
  if (!process.env.REDIS_URL) {
    console.error("[resend-webhook] REDIS_URL is missing; email not processed");
    return Response.json(
      { error: "REDIS_URL is not set on this deployment." },
      { status: 503 }
    );
  }

  const { channelBot } = await import("@/lib/channels/bot");
  // The adapter exists only when its settings are present (see lib/channels/bot.ts).
  const handle = channelBot.webhooks.resend;
  if (!handle) {
    console.error("[resend-webhook] adapter is not running");
    return Response.json(
      { error: "Email is not configured on this deployment." },
      { status: 503 }
    );
  }
  console.info("[resend-webhook] email received");
  return await handle(request, {
    waitUntil: (task) => after(() => task),
  });
}
