import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  originFromChatContext,
  originLabel,
  originNeedsPrivateDelivery,
  parseApprovalOrigin,
} from "@/lib/approvals/origin";

describe("approval origin", () => {
  it("reads a stored origin and ignores unknown surfaces", () => {
    assert.deepEqual(
      parseApprovalOrigin({
        chatId: "chat-1",
        provider: "telegram",
        surface: "telegram",
        threadId: "telegram:1",
      }),
      {
        chatId: "chat-1",
        provider: "telegram",
        surface: "telegram",
        threadId: "telegram:1",
      }
    );
    assert.deepEqual(parseApprovalOrigin({ surface: "email" }), {
      surface: "email",
    });
    assert.equal(parseApprovalOrigin({ surface: "sms" }), null);
  });

  it("sends meetings, calls, and groups to a private destination", () => {
    assert.equal(
      originNeedsPrivateDelivery({ meetingId: "m1", surface: "meeting" }),
      true
    );
    assert.equal(
      originNeedsPrivateDelivery({ callId: "c1", surface: "call" }),
      true
    );
    assert.equal(
      originNeedsPrivateDelivery({
        group: true,
        surface: "slack",
        threadId: "slack:C1",
      }),
      true
    );
    assert.equal(
      originNeedsPrivateDelivery({
        surface: "telegram",
        threadId: "telegram:1",
      }),
      false
    );
    assert.equal(
      originNeedsPrivateDelivery({
        surface: "discord",
        threadId: "discord:@me:123",
      }),
      false
    );
    assert.equal(
      originNeedsPrivateDelivery({
        surface: "discord",
        threadId: "discord:guild:123",
      }),
      true
    );
  });

  it("labels the origin for the Missions page", () => {
    assert.equal(originLabel({ surface: "web" }), "Web chat");
    assert.equal(originLabel({ surface: "email" }), "Email");
    assert.equal(originLabel({ surface: "discord" }), "Discord");
    assert.equal(
      originLabel({ group: true, surface: "discord" }),
      "Discord server"
    );
    assert.equal(
      originLabel({ group: true, surface: "telegram" }),
      "Telegram group"
    );
    assert.equal(originLabel(null), "Unknown");
  });

  it("builds a channel origin from the turn context", () => {
    assert.deepEqual(
      originFromChatContext({
        channel: true,
        chatId: "chat-1",
        provider: "slack",
        threadId: "slack:D1",
      }),
      {
        chatId: "chat-1",
        provider: "slack",
        surface: "slack",
        threadId: "slack:D1",
      }
    );
    assert.deepEqual(
      originFromChatContext({
        channel: true,
        chatId: "chat-1",
        provider: "email",
        threadId: "resend:owner@example.com",
      }),
      {
        chatId: "chat-1",
        provider: "email",
        surface: "email",
        threadId: "resend:owner@example.com",
      }
    );
    assert.deepEqual(
      originFromChatContext({
        channel: true,
        chatId: "chat-1",
        provider: "discord",
        threadId: "discord:@me:123",
      }),
      {
        chatId: "chat-1",
        provider: "discord",
        surface: "discord",
        threadId: "discord:@me:123",
      }
    );
    assert.deepEqual(originFromChatContext({ chatId: "chat-1" }), {
      chatId: "chat-1",
      surface: "web",
    });
  });
});
