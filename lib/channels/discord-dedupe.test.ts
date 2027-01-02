import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createMemoryDiscordDedupeStore,
  forwardedDiscordMessageId,
} from "@/lib/channels/discord-dedupe";
import { claimForwardedDiscordMessage } from "@/lib/channels/discord-webhook";

describe("Discord message dedupe", () => {
  it("claims a forwarded message id once", async () => {
    const store = createMemoryDiscordDedupeStore();
    const body = JSON.stringify({
      data: { id: "1234567890" },
      timestamp: 1,
      type: "GATEWAY_MESSAGE_CREATE",
    });
    assert.equal(await claimForwardedDiscordMessage(body, store), "claimed");
    assert.equal(await claimForwardedDiscordMessage(body, store), "duplicate");
  });

  it("ignores reactions and malformed bodies", async () => {
    const store = createMemoryDiscordDedupeStore();
    assert.equal(
      forwardedDiscordMessageId({
        data: { id: "1" },
        type: "GATEWAY_MESSAGE_REACTION_ADD",
      }),
      null
    );
    assert.equal(
      await claimForwardedDiscordMessage("not-json", store),
      "not-message"
    );
  });
});
