import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { describe, it } from "node:test";
import { discordGatewayTokenMatches } from "@/lib/channels/discord-webhook";

function discordPublicKeyHex(
  publicKey: ReturnType<typeof generateKeyPairSync>["publicKey"]
) {
  const der = publicKey.export({ format: "der", type: "spki" });
  return Buffer.from(der.subarray(der.length - 32)).toString("hex");
}

describe("Discord webhook verification", () => {
  it("accepts a matching Gateway forward token and rejects any other", () => {
    assert.equal(discordGatewayTokenMatches("bot-token", "bot-token"), true);
    assert.equal(discordGatewayTokenMatches("other", "bot-token"), false);
    assert.equal(discordGatewayTokenMatches(null, "bot-token"), false);
  });

  it("answers a signed PING and rejects an unsigned interaction", async () => {
    const { publicKey, privateKey } = generateKeyPairSync("ed25519");
    const publicKeyHex = discordPublicKeyHex(publicKey);
    process.env.DISCORD_APPLICATION_ID = "1234567890";
    process.env.DISCORD_BOT_TOKEN = "test-bot-token";
    process.env.DISCORD_PUBLIC_KEY = publicKeyHex;

    const { createDiscordAdapter } = await import("@chat-adapter/discord");
    const adapter = createDiscordAdapter({
      applicationId: "1234567890",
      botToken: "test-bot-token",
      publicKey: publicKeyHex,
    });

    const body = JSON.stringify({ type: 1 });
    const timestamp = "1710000000";
    const signature = sign(
      null,
      Buffer.from(`${timestamp}${body}`),
      privateKey
    ).toString("hex");

    const signed = await adapter.handleWebhook(
      new Request("https://yed.example.com/api/webhooks/discord", {
        body,
        headers: {
          "content-type": "application/json",
          "x-signature-ed25519": signature,
          "x-signature-timestamp": timestamp,
        },
        method: "POST",
      })
    );
    assert.equal(signed.status, 200);
    assert.deepEqual(await signed.json(), { type: 1 });

    const unsigned = await adapter.handleWebhook(
      new Request("https://yed.example.com/api/webhooks/discord", {
        body,
        headers: { "content-type": "application/json" },
        method: "POST",
      })
    );
    assert.equal(unsigned.status, 401);
  });
});
