import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { approvalDestinations } from "@/lib/approvals/destinations";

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
