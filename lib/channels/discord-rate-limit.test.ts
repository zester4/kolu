import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  discordErrorRetryAfterMs,
  discordRetryAfterMs,
} from "@/lib/channels/discord-rate-limit";

describe("Discord rate limits", () => {
  it("reads Retry-After seconds from a 429", () => {
    assert.equal(
      discordRetryAfterMs({
        headers: { get: (name) => (name === "retry-after" ? "1.5" : null) },
        status: 429,
      }),
      1500
    );
    assert.equal(discordRetryAfterMs({ status: 500 }), null);
  });

  it("reads retry_after from the adapter error text", () => {
    const error = new Error(
      'Discord API error: 429 {"message":"You are being rate limited.","retry_after":2}'
    );
    assert.equal(discordErrorRetryAfterMs(error), 2000);
  });
});
