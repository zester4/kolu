import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { after, describe, it } from "node:test";
import { POST } from "@/app/api/webhooks/resend/route";
import {
  emailChannelFromName,
  emailChannelInboundAddress,
  parseEmailSender,
} from "@/lib/channels/email-config";
import {
  approvalShortCode,
  emailAttachmentKind,
  emailAttachmentMediaType,
  emailFromResendThreadId,
  emailPlainBody,
  ignoreInboundEmail,
  normalizeEmailAddress,
  parseEmailApprovalReply,
  parseEmailLinkCommand,
  senderAuthVerdict,
  stripQuotedHistory,
} from "@/lib/channels/email-inbound";
import {
  emailReceivedEvent,
  emailWebhookAlreadyProcessed,
  readEmailThreadReply,
  reconstructRequest,
  rememberEmailThreadReply,
  rememberEmailWebhook,
  resendWebhookHeaders,
  verifyResendWebhook,
} from "@/lib/channels/email-webhook";
import {
  CHANNEL_PROVIDERS,
  emailConfigured,
  providerForThreadId,
} from "@/lib/channels/providers";
import { closeWebhookReplayClient } from "@/lib/webhooks/replay";

after(async () => {
  await closeWebhookReplayClient();
});

const FULL = {
  RESEND_API_KEY: "re_test",
  RESEND_CHANNEL_FROM_ADDRESS: "Yed <bot@example.com>",
  RESEND_WEBHOOK_SECRET: "whsec_test",
};

const SECRET_BYTES = Buffer.from("yed-email-webhook-secret");
const WEBHOOK_SECRET = `whsec_${SECRET_BYTES.toString("base64")}`;

function signBody(body: string, id: string, timestamp: string): string {
  const digest = createHmac("sha256", SECRET_BYTES)
    .update(`${id}.${timestamp}.${body}`)
    .digest("base64");
  return `v1,${digest}`;
}

describe("the email channel", () => {
  it("is a linkable provider, stored in the existing provider column", () => {
    assert.ok((CHANNEL_PROVIDERS as readonly string[]).includes("email"));
    assert.ok("email".length <= 16);
  });

  it("is configured only when the key, the webhook secret and the sender are all set", () => {
    assert.equal(emailConfigured(FULL), true);
    assert.equal(
      emailConfigured({ ...FULL, RESEND_WEBHOOK_SECRET: undefined }),
      false
    );
    assert.equal(
      emailConfigured({ ...FULL, RESEND_API_KEY: undefined }),
      false
    );
    assert.equal(
      emailConfigured({ ...FULL, RESEND_CHANNEL_FROM_ADDRESS: undefined }),
      false
    );
  });

  it("maps the Resend adapter's thread IDs to the email provider", () => {
    assert.equal(providerForThreadId("resend:abc123:bot@example.com"), "email");
    assert.equal(providerForThreadId("resend:user@example.com:abcd"), "email");
    assert.equal(providerForThreadId("telegram:1:2"), "telegram");
  });
});

describe("the sender address", () => {
  it("reads a bare address", () => {
    assert.deepEqual(parseEmailSender("bot@example.com"), {
      fromAddress: "bot@example.com",
    });
  });

  it("reads a name with an address", () => {
    assert.deepEqual(parseEmailSender('"Yed Bot" <bot@example.com>'), {
      fromAddress: "bot@example.com",
      fromName: "Yed Bot",
    });
  });

  it("refuses anything that is not an address", () => {
    assert.equal(parseEmailSender(undefined), null);
    assert.equal(parseEmailSender("not an address"), null);
    assert.equal(parseEmailSender("Yed <not-an-address>"), null);
  });

  it("matches senders case-insensitively", () => {
    assert.equal(
      normalizeEmailAddress("Ada Lovelace <Ada@Example.COM>"),
      "ada@example.com"
    );
  });

  it("reads the optional from-name and inbound address", () => {
    const sender = parseEmailSender("bot@example.com");
    assert.ok(sender);
    assert.equal(
      emailChannelFromName(sender, { RESEND_CHANNEL_FROM_NAME: "Yed Mail" }),
      "Yed Mail"
    );
    assert.equal(
      emailChannelInboundAddress(sender, {
        RESEND_CHANNEL_INBOUND_ADDRESS: "inbox@example.com",
      }),
      "inbox@example.com"
    );
    assert.equal(emailChannelInboundAddress(sender, {}), "bot@example.com");
  });
});

describe("email linking", () => {
  it("reads /link from the first line, a signature, or the subject", () => {
    assert.equal(
      parseEmailLinkCommand({ text: "/link A1B2C3D4E5F6" }),
      "A1B2C3D4E5F6"
    );
    assert.equal(
      parseEmailLinkCommand({
        text: "/link A1B2C3D4E5F6\n\n--\nAda\nSent from my iPhone",
      }),
      "A1B2C3D4E5F6"
    );
    assert.equal(
      parseEmailLinkCommand({
        subject: "/link A1B2C3D4E5F6",
        text: "Please link this address.",
      }),
      "A1B2C3D4E5F6"
    );
  });

  it("reads a code from an HTML-only body and ignores quoted history", () => {
    const html = "<p>/link A1B2C3D4E5F6</p>";
    assert.equal(
      parseEmailLinkCommand({ text: emailPlainBody({ html, text: "" }) }),
      "A1B2C3D4E5F6"
    );
    assert.equal(
      parseEmailLinkCommand({
        text: "Thanks\n\nOn Tue, Yed wrote:\n> /link A1B2C3D4E5F6",
      }),
      null
    );
  });
});

describe("email threading", () => {
  it("keeps a follow-up on the same thread through In-Reply-To", async () => {
    const { ThreadResolver } = await import(
      "../../node_modules/@resend/chat-sdk-adapter/dist/thread-resolver.js"
    );
    const resolver = new ThreadResolver();
    const first = await resolver.resolveThreadId({
      inReplyTo: undefined,
      messageId: "<root@mail.example>",
      references: undefined,
      toAddress: "ada@example.com",
    });
    const followUp = await resolver.resolveThreadId({
      inReplyTo: "<root@mail.example>",
      messageId: "<reply@mail.example>",
      references: undefined,
      toAddress: "ada@example.com",
    });
    const other = await resolver.resolveThreadId({
      inReplyTo: undefined,
      messageId: "<other@mail.example>",
      references: undefined,
      toAddress: "ada@example.com",
    });
    assert.equal(followUp, first);
    assert.notEqual(other, first);
    const headers = await resolver.getReplyHeaders(first);
    assert.equal(headers?.["In-Reply-To"], "<reply@mail.example>");
    assert.match(headers?.References ?? "", /<root@mail.example>/);
  });

  it("reads the sender address out of a Resend thread id", () => {
    assert.equal(
      emailFromResendThreadId("resend:ada@example.com:abcd1234"),
      "ada@example.com"
    );
    assert.equal(emailFromResendThreadId("telegram:1:2"), null);
  });

  it("remembers the last inbound Message-ID for a later file reply", async () => {
    await rememberEmailThreadReply("resend:ada@example.com:abcd1234", {
      messageId: "<root@mail.example>",
      subject: "Quarterly note",
    });
    assert.deepEqual(
      await readEmailThreadReply("resend:ada@example.com:abcd1234"),
      {
        messageId: "<root@mail.example>",
        subject: "Quarterly note",
      }
    );
  });
});

describe("email attachments", () => {
  it("keeps PowerPoint, HTML and Excel as document attachments", () => {
    assert.equal(
      emailAttachmentMediaType({
        filename: "deck.pptx",
        mimeType: "application/octet-stream",
      }),
      "application/vnd.openxmlformats-officedocument.presentationml.presentation"
    );
    assert.equal(
      emailAttachmentMediaType({
        filename: "report.html",
        mimeType: "application/octet-stream",
      }),
      "text/html"
    );
    assert.equal(
      emailAttachmentMediaType({
        filename: "sheet.xlsx",
        mimeType: "application/octet-stream",
      }),
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    assert.equal(
      emailAttachmentKind({
        filename: "report.html",
        mimeType: "text/html",
      }),
      "file"
    );
    assert.equal(
      emailAttachmentKind({
        filename: "deck.pptx",
        mimeType:
          "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      }),
      "file"
    );
  });
});

describe("quoted history and loop guards", () => {
  it("strips quoted replies before the agent sees the text", () => {
    assert.equal(
      stripQuotedHistory(
        "Please draft the note.\n\nOn Mon, 1 Jan 2027 Yed wrote:\n> earlier reply"
      ),
      "Please draft the note."
    );
  });

  it("ignores mail from our own address, auto-replies, bounces and lists", () => {
    assert.equal(
      ignoreInboundEmail({
        fromAddress: "bot@example.com",
        ownAddress: "bot@example.com",
      }),
      "own-address"
    );
    assert.equal(
      ignoreInboundEmail({
        fromAddress: "ada@example.com",
        headers: { "Auto-Submitted": "auto-replied" },
        ownAddress: "bot@example.com",
      }),
      "auto-reply"
    );
    assert.equal(
      ignoreInboundEmail({
        fromAddress: "ada@example.com",
        headers: { "X-Autoreply": "yes" },
        ownAddress: "bot@example.com",
      }),
      "auto-reply"
    );
    assert.equal(
      ignoreInboundEmail({
        fromAddress: "ada@example.com",
        headers: { Precedence: "bulk" },
        ownAddress: "bot@example.com",
      }),
      "bulk"
    );
    assert.equal(
      ignoreInboundEmail({
        fromAddress: "mailer-daemon@example.com",
        ownAddress: "bot@example.com",
      }),
      "bounce"
    );
    assert.equal(
      ignoreInboundEmail({
        fromAddress: "noreply@example.com",
        ownAddress: "bot@example.com",
      }),
      "no-reply"
    );
  });

  it("fails closed on a DMARC fail from Resend authentication", () => {
    assert.equal(
      senderAuthVerdict(undefined, {
        dkim: "fail",
        dmarc: "fail",
        spf: "fail",
      }),
      "fail"
    );
    assert.equal(
      senderAuthVerdict(undefined, {
        dkim: "pass",
        dmarc: "pass",
        spf: "pass",
      }),
      "pass"
    );
    assert.equal(senderAuthVerdict(undefined, null), "unknown");
  });
});

describe("email approval replies", () => {
  it("parses APPROVE and REJECT codes and ignores quoted history", () => {
    assert.deepEqual(parseEmailApprovalReply("APPROVE AB12CD34"), {
      code: "AB12CD34",
      decision: "approved",
    });
    assert.deepEqual(parseEmailApprovalReply("reject ab12cd34\n\n> old"), {
      code: "AB12CD34",
      decision: "rejected",
    });
    assert.equal(parseEmailApprovalReply("please approve the invoice"), null);
    assert.equal(
      approvalShortCode("9f1c2e4a-7b3d-4e5f-8a6b-0c1d2e3f4a5b"),
      "9F1C2E4A"
    );
  });
});

describe("the Resend webhook", () => {
  it("accepts a valid Svix signature over the raw body", () => {
    const body = JSON.stringify({
      data: { email_id: "re_123" },
      type: "email.received",
    });
    const id = "msg_1";
    const timestamp = String(Math.floor(Date.now() / 1000));
    const verified = verifyResendWebhook({
      apiKey: "re_test",
      body,
      headers: {
        id,
        signature: signBody(body, id, timestamp),
        timestamp,
      },
      webhookSecret: WEBHOOK_SECRET,
    });
    assert.ok(verified);
    assert.deepEqual(emailReceivedEvent(verified), {
      emailId: "re_123",
      type: "email.received",
    });
  });

  it("rejects a bad signature and a missing header set", () => {
    const body = '{"type":"email.received"}';
    assert.equal(
      verifyResendWebhook({
        apiKey: "re_test",
        body,
        headers: {
          id: "msg_1",
          signature: "v1,not-a-real-signature",
          timestamp: String(Math.floor(Date.now() / 1000)),
        },
        webhookSecret: WEBHOOK_SECRET,
      }),
      null
    );
    assert.equal(
      resendWebhookHeaders(
        new Request("https://yed.example.com/api/webhooks/resend", {
          method: "POST",
        })
      ),
      null
    );
  });

  it("keeps the raw body when the request is reconstructed", async () => {
    const body = '{"hello":"world"}';
    const original = new Request(
      "https://yed.example.com/api/webhooks/resend",
      {
        body,
        headers: { "content-type": "application/json", "svix-id": "msg_1" },
        method: "POST",
      }
    );
    const copy = reconstructRequest(original, body);
    assert.equal(await copy.text(), body);
    assert.equal(copy.headers.get("svix-id"), "msg_1");
  });

  it("rejects a webhook POST with a bad signature", async () => {
    const previous = {
      from: process.env.RESEND_CHANNEL_FROM_ADDRESS,
      key: process.env.RESEND_API_KEY,
      redis: process.env.REDIS_URL,
      secret: process.env.RESEND_WEBHOOK_SECRET,
    };
    process.env.RESEND_API_KEY = "re_test";
    process.env.RESEND_WEBHOOK_SECRET = WEBHOOK_SECRET;
    process.env.RESEND_CHANNEL_FROM_ADDRESS = "bot@example.com";
    process.env.REDIS_URL = previous.redis ?? "redis://localhost:6379";
    try {
      const response = await POST(
        new Request("https://yed.example.com/api/webhooks/resend", {
          body: '{"type":"email.received"}',
          headers: {
            "content-type": "application/json",
            "svix-id": "msg_bad",
            "svix-signature": "v1,aaaa",
            "svix-timestamp": String(Math.floor(Date.now() / 1000)),
          },
          method: "POST",
        })
      );
      assert.equal(response.status, 401);
    } finally {
      process.env.RESEND_API_KEY = previous.key;
      process.env.RESEND_WEBHOOK_SECRET = previous.secret;
      process.env.RESEND_CHANNEL_FROM_ADDRESS = previous.from;
      if (previous.redis === undefined) {
        delete process.env.REDIS_URL;
      } else {
        process.env.REDIS_URL = previous.redis;
      }
    }
  });

  it("treats a remembered Svix id or Resend email id as a duplicate", async () => {
    const svixId = `msg_idem_${Date.now()}`;
    const emailId = `re_idem_${Date.now()}`;
    assert.equal(
      await emailWebhookAlreadyProcessed({ emailId, svixId }),
      false
    );
    await rememberEmailWebhook({ emailId, svixId });
    assert.equal(await emailWebhookAlreadyProcessed({ emailId, svixId }), true);
    assert.equal(
      await emailWebhookAlreadyProcessed({
        emailId,
        svixId: `${svixId}_other`,
      }),
      true
    );
  });

  it("acknowledges a retried delivery without treating other events as mail", async () => {
    const previous = {
      from: process.env.RESEND_CHANNEL_FROM_ADDRESS,
      key: process.env.RESEND_API_KEY,
      redis: process.env.REDIS_URL,
      secret: process.env.RESEND_WEBHOOK_SECRET,
    };
    process.env.RESEND_API_KEY = "re_test";
    process.env.RESEND_WEBHOOK_SECRET = WEBHOOK_SECRET;
    process.env.RESEND_CHANNEL_FROM_ADDRESS = "bot@example.com";
    process.env.REDIS_URL = previous.redis ?? "redis://localhost:6379";
    const body = JSON.stringify({
      data: { email_id: "re_other" },
      type: "email.delivered",
    });
    const id = "msg_delivered";
    const timestamp = String(Math.floor(Date.now() / 1000));
    try {
      const response = await POST(
        new Request("https://yed.example.com/api/webhooks/resend", {
          body,
          headers: {
            "content-type": "application/json",
            "svix-id": id,
            "svix-signature": signBody(body, id, timestamp),
            "svix-timestamp": timestamp,
          },
          method: "POST",
        })
      );
      assert.equal(response.status, 200);
    } finally {
      process.env.RESEND_API_KEY = previous.key;
      process.env.RESEND_WEBHOOK_SECRET = previous.secret;
      process.env.RESEND_CHANNEL_FROM_ADDRESS = previous.from;
      if (previous.redis === undefined) {
        delete process.env.REDIS_URL;
      } else {
        process.env.REDIS_URL = previous.redis;
      }
    }
  });
});
