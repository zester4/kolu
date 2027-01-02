import "server-only";

import { Resend } from "resend";
import type { DeliverableFile } from "@/lib/channels/durable-turn";
import {
  emailChannelFromName,
  parseEmailSender,
} from "@/lib/channels/email-config";
import {
  emailAttachmentMediaType,
  emailFromResendThreadId,
} from "@/lib/channels/email-inbound";
import { readOwnedFile } from "@/lib/files/uploads";

function channelFromHeader(): string | null {
  const sender = parseEmailSender(process.env.RESEND_CHANNEL_FROM_ADDRESS);
  if (!sender) {
    return null;
  }
  const name = emailChannelFromName(sender);
  return `${name} <${sender.fromAddress}>`;
}

export async function sendEmailChannelFiles(input: {
  files: DeliverableFile[];
  inReplyTo?: string;
  references?: string;
  subject?: string;
  threadId: string;
  to: string;
}): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = channelFromHeader();
  if (!(apiKey && from && input.files.length > 0)) {
    return false;
  }
  const attachments = (
    await Promise.all(
      input.files.map(async (file) => {
        const stored = await readOwnedFile(file.pathname);
        if (!stored) {
          return null;
        }
        return {
          content: stored.data,
          contentType: emailAttachmentMediaType({
            filename: file.name,
            mimeType: file.mediaType,
          }),
          filename: file.name,
        };
      })
    )
  ).flatMap((file) => (file ? [file] : []));
  if (attachments.length === 0) {
    return false;
  }
  const headers: Record<string, string> = {};
  if (input.inReplyTo) {
    headers["In-Reply-To"] = input.inReplyTo;
  }
  if (input.references) {
    headers.References = input.references;
  }
  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send({
    attachments,
    from,
    headers: Object.keys(headers).length > 0 ? headers : undefined,
    subject: input.subject?.trim() || "Files from Yed",
    text:
      attachments.length === 1
        ? `Here is ${attachments[0]?.filename}.`
        : `Here are ${attachments.length} files.`,
    to: [input.to],
  });
  if (error) {
    console.error("[email-channel] file send failed", {
      errorName: error.name,
    });
    return false;
  }
  return true;
}

export async function openEmailThread(address: string): Promise<string | null> {
  const { channelBot } = await import("@/lib/channels/bot");
  const adapter = channelBot.getAdapter("resend") as
    | { openDM?: (email: string) => Promise<string> }
    | undefined;
  if (!adapter?.openDM) {
    return null;
  }
  return adapter.openDM(address);
}

export function recipientForEmailThread(threadId: string): string | null {
  return emailFromResendThreadId(threadId);
}
