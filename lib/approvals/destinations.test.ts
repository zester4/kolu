import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  approvalDestinations,
  deliveryWherePosted,
} from "@/lib/approvals/destinations";

describe("approval destinations", () => {
  it("posts to the origin thread and the preferred channel when they differ", () => {
    const destinations = approvalDestinations({
      origin: {
        provider: "telegram",
        surface: "telegram",
        threadId: "telegram:1",
      },
      preferred: { provider: "slack", threadId: "slack:D1" },
    });
    assert.deepEqual(
      destinations.map((item) => item.destination),
      ["telegram:1", "slack:D1"]
    );
  });

  it("deduplicates when the origin is already the preferred channel", () => {
    const destinations = approvalDestinations({
      origin: {
        provider: "telegram",
        surface: "telegram",
        threadId: "telegram:1",
      },
      preferred: { provider: "telegram", threadId: "telegram:1" },
    });
    assert.equal(destinations.length, 1);
  });

  it("does not post meeting details into the live meeting thread", () => {
    const destinations = approvalDestinations({
      origin: {
        meetingId: "meet-1",
        surface: "meeting",
        threadId: "meeting:live",
      },
      preferred: { provider: "telegram", threadId: "telegram:owner" },
    });
    assert.deepEqual(
      destinations.map((item) => item.destination),
      ["telegram:owner"]
    );
  });

  it("posts an email-origin approval to the email thread", () => {
    const destinations = approvalDestinations({
      origin: {
        provider: "email",
        surface: "email",
        threadId: "resend:owner@example.com",
      },
      preferred: null,
    });
    assert.deepEqual(destinations, [
      {
        destination: "resend:owner@example.com",
        kind: "channel",
        provider: "email",
        threadId: "resend:owner@example.com",
      },
    ]);
    assert.equal(deliveryWherePosted(destinations), "email");
  });

  it("posts a Discord DM approval and skips a Discord server thread", () => {
    const dm = approvalDestinations({
      origin: {
        provider: "discord",
        surface: "discord",
        threadId: "discord:@me:123",
      },
      preferred: null,
    });
    assert.deepEqual(dm, [
      {
        destination: "discord:@me:123",
        kind: "channel",
        provider: "discord",
        threadId: "discord:@me:123",
      },
    ]);
    assert.equal(deliveryWherePosted(dm), "Discord");

    const guild = approvalDestinations({
      origin: {
        group: true,
        provider: "discord",
        surface: "discord",
        threadId: "discord:guild:123",
      },
      preferred: { provider: "discord", threadId: "discord:@me:123" },
    });
    assert.deepEqual(
      guild.map((item) => item.destination),
      ["discord:@me:123"]
    );

    const guildPreferred = approvalDestinations({
      origin: { chatId: "chat-1", surface: "web" },
      preferred: { provider: "discord", threadId: "discord:guild:123" },
    });
    assert.deepEqual(guildPreferred, [
      { destination: "web:chat-1", kind: "web" },
    ]);
  });

  it("falls back to the web chat when no channel applies", () => {
    const destinations = approvalDestinations({
      origin: { chatId: "chat-1", surface: "web" },
      preferred: null,
    });
    assert.deepEqual(destinations, [
      { destination: "web:chat-1", kind: "web" },
    ]);
  });
});
