import { after } from "next/server";
import {
  emailReceivedEvent,
  emailWebhookAlreadyProcessed,
  reconstructRequest,
  recordEmailLastInbound,
  rememberEmailWebhook,
  resendWebhookHeaders,
  verifyResendWebhook,
} from "@/lib/channels/email-webhook";

export const runtime = "nodejs";
export const maxDuration = 300;

// Inbound email from Resend. The raw body is required for the Svix signature.
// After a valid email.received event the adapter hands the agent turn to
// waitUntil, the same way Telegram and Slack do.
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
  if (!process.env.RESEND_CHANNEL_FROM_ADDRESS) {
    console.error("[resend-webhook] RESEND_CHANNEL_FROM_ADDRESS is missing");
    return Response.json(
      { error: "Email is not configured on this deployment." },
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

  const headers = resendWebhookHeaders(request);
  if (!headers) {
    return Response.json(
      { error: "Missing webhook signature headers." },
      { status: 401 }
    );
  }

  const body = await request.text();
  const verified = verifyResendWebhook({
    apiKey: process.env.RESEND_API_KEY,
    body,
    headers,
    webhookSecret: process.env.RESEND_WEBHOOK_SECRET,
  });
  if (!verified) {
    return Response.json(
      { error: "Webhook signature is invalid." },
      { status: 401 }
    );
  }

  const event = emailReceivedEvent(verified);
  if (event?.type !== "email.received") {
    return new Response(null, { status: 200 });
  }

  if (
    await emailWebhookAlreadyProcessed({
      emailId: event.emailId,
      svixId: headers.id,
    })
  ) {
    return new Response(null, { status: 200 });
  }

  const { channelBot } = await import("@/lib/channels/bot");
  const handle = channelBot.webhooks.resend;
  if (!handle) {
    console.error("[resend-webhook] adapter is not running");
    return Response.json(
      { error: "Email is not configured on this deployment." },
      { status: 503 }
    );
  }
  console.info("[resend-webhook] email received");
  const response = await handle(reconstructRequest(request, body), {
    waitUntil: (task) => after(() => task),
  });
  // Store the Svix id and Resend email id only after the adapter accepts the
  // delivery, so a failed first attempt can still be retried.
  if (response.ok) {
    await rememberEmailWebhook({ emailId: event.emailId, svixId: headers.id });
    await recordEmailLastInbound();
  }
  return response;
}
