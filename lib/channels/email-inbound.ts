// Pure helpers for inbound email: linking, quoted history, loop guards, and
// sender authentication. Tested without Resend or Redis.

import { isChannelDocument } from "@/lib/channels/attachment-rules";
import { parseChannelLinkCommand } from "@/lib/channels/link-code";
import { mimeFromFileName } from "@/lib/files/agent-file-rules";

const ADDRESS = /[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+/;
const LINK_IN_TEXT =
  /(?:^|\n)\s*(?:\/)?(?:link|start)(?:@[A-Za-z0-9_]+)?\s+([A-Fa-f0-9]{12})\b/i;
const APPROVAL_REPLY =
  /^\s*(approve|reject|decline)\s+([A-Fa-f0-9]{4,12})\s*$/i;
const QUOTE_HEADER =
  /^(On .+ wrote:|-----Original Message-----|From:\s|Sent:\s|________________________________)$/i;
const AUTO_SUBMITTED = /^(auto-replied|auto-generated|auto-notified)$/i;
const PRECEDENCE_SKIP = /^(bulk|list|junk)$/i;
const NO_REPLY =
  /^(no-?reply|mailer-daemon|postmaster|bounce|notifications?)@/i;
const AUTH_FAIL = /\b(spf|dkim|dmarc)=(fail|softfail|permerror|temperror)\b/i;
const AUTH_PASS = /\b(spf|dkim|dmarc)=pass\b/i;

export function normalizeEmailAddress(
  raw: string | undefined | null
): string | null {
  const value = raw?.trim();
  if (!value) {
    return null;
  }
  const angled = /<([^<>]+)>/.exec(value);
  const address = (angled?.[1] ?? value).trim().toLowerCase();
  return ADDRESS.test(address) ? address : null;
}

export function headerValue(
  headers: Record<string, string> | undefined,
  name: string
): string | undefined {
  if (!headers) {
    return;
  }
  const wanted = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === wanted && value.trim()) {
      return value;
    }
  }
}

export function stripQuotedHistory(text: string): string {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const kept: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith(">")) {
      break;
    }
    if (QUOTE_HEADER.test(trimmed) && kept.some((entry) => entry.trim())) {
      break;
    }
    kept.push(line);
  }
  return kept.join("\n").trim();
}

export function htmlToPlainText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function emailPlainBody(input: {
  html?: string | null;
  text?: string | null;
}): string {
  const text = input.text?.trim();
  if (text) {
    return text;
  }
  return input.html ? htmlToPlainText(input.html) : "";
}

export function parseEmailLinkCommand(input: {
  subject?: string | null;
  text: string;
}): string | null {
  const body = stripQuotedHistory(input.text);
  const fromBody = parseChannelLinkCommand(body);
  if (fromBody) {
    return fromBody;
  }
  const firstLines = body.split("\n").slice(0, 8).join("\n");
  const loose = LINK_IN_TEXT.exec(firstLines);
  if (loose?.[1]) {
    return loose[1].toUpperCase();
  }
  const subject = input.subject?.trim() ?? "";
  return (
    parseChannelLinkCommand(subject) ??
    LINK_IN_TEXT.exec(subject)?.[1]?.toUpperCase() ??
    null
  );
}

export function parseEmailApprovalReply(
  text: string
): { code: string; decision: "approved" | "rejected" } | null {
  const first = stripQuotedHistory(text).split("\n").at(0) ?? "";
  const match = APPROVAL_REPLY.exec(first);
  if (!match?.[1] || !match[2]) {
    return null;
  }
  const verb = match[1].toLowerCase();
  return {
    code: match[2].toUpperCase(),
    decision: verb === "approve" ? "approved" : "rejected",
  };
}

export function approvalShortCode(approvalId: string): string {
  return approvalId.replace(/-/g, "").slice(0, 8).toUpperCase();
}

export type EmailIgnoreReason =
  | "auto-reply"
  | "bounce"
  | "bulk"
  | "no-reply"
  | "own-address";

export function ignoreInboundEmail(input: {
  fromAddress: string;
  fromHeader?: string;
  headers?: Record<string, string>;
  ownAddress: string;
  subject?: string | null;
}): EmailIgnoreReason | null {
  const from = input.fromAddress.toLowerCase();
  const own = input.ownAddress.toLowerCase();
  if (from === own) {
    return "own-address";
  }
  if (NO_REPLY.test(from) || NO_REPLY.test(input.fromHeader ?? "")) {
    return from.includes("mailer-daemon") || from.includes("postmaster")
      ? "bounce"
      : "no-reply";
  }
  const auto = headerValue(input.headers, "Auto-Submitted");
  if (auto && AUTO_SUBMITTED.test(auto.trim())) {
    return "auto-reply";
  }
  if (headerValue(input.headers, "X-Autoreply")) {
    return "auto-reply";
  }
  const precedence = headerValue(input.headers, "Precedence");
  if (precedence && PRECEDENCE_SKIP.test(precedence.trim())) {
    return "bulk";
  }
  const subject = input.subject?.toLowerCase() ?? "";
  if (
    subject.includes("undeliverable") ||
    subject.includes("delivery status notification") ||
    subject.includes("mail delivery failed")
  ) {
    return "bounce";
  }
  return null;
}

export type SenderAuthVerdict = "fail" | "pass" | "unknown";

// Uses Resend's Authentication-Results (SPF, DKIM, DMARC) when the receiving
// payload includes them. A missing header is unknown: the webhook signature
// still proves Resend accepted the message, but a forged From is possible.
export function senderAuthVerdict(
  headers: Record<string, string> | undefined,
  authentication?: {
    dkim?: string | null;
    dmarc?: string | null;
    spf?: string | null;
  } | null
): SenderAuthVerdict {
  if (authentication) {
    const dmarc = authentication.dmarc?.toLowerCase();
    const spf = authentication.spf?.toLowerCase();
    const dkim = authentication.dkim?.toLowerCase();
    if (dmarc === "fail" || (spf === "fail" && dkim === "fail")) {
      return "fail";
    }
    if (dmarc === "pass" || spf === "pass" || dkim === "pass") {
      return "pass";
    }
  }
  const results =
    headerValue(headers, "Authentication-Results") ??
    headerValue(headers, "ARC-Authentication-Results");
  if (!results) {
    return "unknown";
  }
  if (AUTH_FAIL.test(results) && !AUTH_PASS.test(results)) {
    return "fail";
  }
  if (/\bdmarc=fail\b/i.test(results)) {
    return "fail";
  }
  if (AUTH_PASS.test(results)) {
    return "pass";
  }
  return "unknown";
}

// Resend often reports inbound files as application/octet-stream. Use the
// filename so PowerPoint, HTML, and Excel stay documents, not unknown blobs.
export function emailAttachmentMediaType(input: {
  filename?: string | null;
  mimeType?: string | null;
}): string {
  const reported = input.mimeType?.split(";")[0]?.trim().toLowerCase() ?? "";
  if (reported && reported !== "application/octet-stream") {
    return reported;
  }
  if (input.filename) {
    return mimeFromFileName(input.filename);
  }
  return reported || "application/octet-stream";
}

export function emailAttachmentKind(input: {
  filename?: string | null;
  mimeType?: string | null;
}): "audio" | "file" | "image" {
  const mimeType = emailAttachmentMediaType(input);
  if (isChannelDocument({ mimeType, name: input.filename ?? undefined })) {
    return "file";
  }
  if (mimeType.startsWith("image/")) {
    return "image";
  }
  if (mimeType.startsWith("audio/")) {
    return "audio";
  }
  return "file";
}

export function emailFromResendThreadId(threadId: string): string | null {
  const parts = threadId.split(":");
  if (parts[0] !== "resend" || !parts[1]) {
    return null;
  }
  return normalizeEmailAddress(parts[1]);
}
