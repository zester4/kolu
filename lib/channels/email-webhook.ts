import { Resend } from "resend";
import {
  rememberWebhookDelivery,
  webhookAlreadyProcessed,
} from "@/lib/webhooks/replay";

const LAST_INBOUND_KEY = "yed:email:last-inbound";
const THREAD_REPLY_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const threadReplies = new Map<
  string,
  { messageId?: string; subject?: string }
>();

export type EmailThreadReply = {
  messageId?: string;
  subject?: string;
};

function threadReplyKey(threadId: string): string {
  return `yed:email:thread-reply:${threadId}`;
}

export type ResendWebhookHeaders = {
  id: string;
  signature: string;
  timestamp: string;
};

export function resendWebhookHeaders(
  request: Request
): ResendWebhookHeaders | null {
  const id = request.headers.get("svix-id") ?? "";
  const timestamp = request.headers.get("svix-timestamp") ?? "";
  const signature = request.headers.get("svix-signature") ?? "";
  if (!(id && timestamp && signature)) {
    return null;
  }
  return { id, signature, timestamp };
}

export function verifyResendWebhook(input: {
  apiKey: string;
  body: string;
  headers: ResendWebhookHeaders;
  webhookSecret: string;
}): unknown | null {
  try {
    return new Resend(input.apiKey).webhooks.verify({
      headers: {
        id: input.headers.id,
        signature: input.headers.signature,
        timestamp: input.headers.timestamp,
      },
      payload: input.body,
      webhookSecret: input.webhookSecret,
    });
  } catch {
    return null;
  }
}

export function emailReceivedEvent(payload: unknown): {
  emailId: string;
  type: string;
} | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }
  const type = "type" in payload ? payload.type : undefined;
  if (typeof type !== "string") {
    return null;
  }
  const data = "data" in payload ? payload.data : undefined;
  const emailId =
    data &&
    typeof data === "object" &&
    "email_id" in data &&
    typeof data.email_id === "string"
      ? data.email_id
      : "";
  return { emailId, type };
}

export async function emailWebhookAlreadyProcessed(input: {
  emailId: string;
  svixId: string;
}): Promise<boolean> {
  if (input.svixId && (await webhookAlreadyProcessed("resend", input.svixId))) {
    return true;
  }
  if (
    input.emailId &&
    (await webhookAlreadyProcessed("resend-email", input.emailId))
  ) {
    return true;
  }
  return false;
}

export async function rememberEmailWebhook(input: {
  emailId: string;
  svixId: string;
}): Promise<void> {
  if (input.svixId) {
    await rememberWebhookDelivery("resend", input.svixId);
  }
  if (input.emailId) {
    await rememberWebhookDelivery("resend-email", input.emailId);
  }
}

export async function recordEmailLastInbound(
  at: Date = new Date()
): Promise<void> {
  const { createClient } = await import("redis");
  if (!process.env.REDIS_URL) {
    return;
  }
  const client = createClient({ url: process.env.REDIS_URL });
  client.on("error", () => undefined);
  try {
    await client.connect();
    await client.set(LAST_INBOUND_KEY, at.toISOString());
  } catch {
    // Status can live without this timestamp.
  } finally {
    if (client.isOpen) {
      await client.quit().catch(() => undefined);
    }
  }
}

export async function readEmailLastInbound(): Promise<string | null> {
  if (!process.env.REDIS_URL) {
    return null;
  }
  const { createClient } = await import("redis");
  const client = createClient({ url: process.env.REDIS_URL });
  client.on("error", () => undefined);
  try {
    await client.connect();
    return (await client.get(LAST_INBOUND_KEY)) ?? null;
  } catch {
    return null;
  } finally {
    if (client.isOpen) {
      await client.quit().catch(() => undefined);
    }
  }
}

export async function rememberEmailThreadReply(
  threadId: string,
  reply: EmailThreadReply
): Promise<void> {
  if (!threadId) {
    return;
  }
  threadReplies.set(threadId, reply);
  if (!process.env.REDIS_URL) {
    return;
  }
  const { createClient } = await import("redis");
  const client = createClient({ url: process.env.REDIS_URL });
  client.on("error", () => undefined);
  try {
    await client.connect();
    await client.set(threadReplyKey(threadId), JSON.stringify(reply), {
      PX: THREAD_REPLY_TTL_MS,
    });
  } catch {
    // File replies can still use the in-memory copy on this process.
  } finally {
    if (client.isOpen) {
      await client.quit().catch(() => undefined);
    }
  }
}

export async function readEmailThreadReply(
  threadId: string
): Promise<EmailThreadReply | null> {
  if (!threadId) {
    return null;
  }
  if (process.env.REDIS_URL) {
    const { createClient } = await import("redis");
    const client = createClient({ url: process.env.REDIS_URL });
    client.on("error", () => undefined);
    try {
      await client.connect();
      const stored = await client.get(threadReplyKey(threadId));
      if (stored) {
        const parsed: unknown = JSON.parse(stored);
        if (parsed && typeof parsed === "object") {
          const messageId =
            "messageId" in parsed && typeof parsed.messageId === "string"
              ? parsed.messageId
              : undefined;
          const subject =
            "subject" in parsed && typeof parsed.subject === "string"
              ? parsed.subject
              : undefined;
          return { messageId, subject };
        }
      }
    } catch {
      // Fall through to the in-memory copy.
    } finally {
      if (client.isOpen) {
        await client.quit().catch(() => undefined);
      }
    }
  }
  return threadReplies.get(threadId) ?? null;
}

export function reconstructRequest(request: Request, body: string): Request {
  return new Request(request.url, {
    body,
    headers: request.headers,
    method: request.method,
  });
}
