import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseEmailSender } from "@/lib/channels/email-config";
import {
  CHANNEL_PROVIDERS,
  emailConfigured,
  providerForThreadId,
} from "@/lib/channels/providers";

const FULL = {
  RESEND_API_KEY: "re_test",
  RESEND_CHANNEL_FROM_ADDRESS: "Yed <bot@example.com>",
  RESEND_WEBHOOK_SECRET: "whsec_test",
};

describe("the email channel", () => {
  it("is a linkable provider, stored in the existing provider column", () => {
    assert.ok((CHANNEL_PROVIDERS as readonly string[]).includes("email"));
    // The column is 16 characters; "email" fits without a migration.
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
});
