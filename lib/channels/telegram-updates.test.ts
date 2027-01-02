import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  TELEGRAM_ALLOWED_UPDATES,
  telegramWebhookNeedsRepair,
} from "@/lib/channels/telegram-updates";

describe("telegram webhook updates", () => {
  it("asks for messages, button presses, and reactions", () => {
    assert.deepEqual(
      [...TELEGRAM_ALLOWED_UPDATES],
      ["message", "callback_query", "message_reaction"]
    );
  });

  it("repairs a webhook that only subscribed to messages", () => {
    assert.equal(
      telegramWebhookNeedsRepair({
        allowedUpdates: ["message"],
        expectedUrl: "https://yed.example/api/webhooks/telegram",
        webhookUrl: "https://yed.example/api/webhooks/telegram",
      }),
      true
    );
  });

  it("leaves a complete webhook alone", () => {
    assert.equal(
      telegramWebhookNeedsRepair({
        allowedUpdates: ["message", "callback_query", "message_reaction"],
        expectedUrl: "https://yed.example/api/webhooks/telegram",
        webhookUrl: "https://yed.example/api/webhooks/telegram",
      }),
      false
    );
  });
});
