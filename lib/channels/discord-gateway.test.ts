import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  DISCORD_GATEWAY_CRON,
  DISCORD_GATEWAY_PATH,
  DISCORD_LISTENER_MS,
  DISCORD_WEBHOOK_PATH,
  discordGatewayTarget,
} from "@/lib/channels/discord-gateway";

const saved = { ...process.env };

describe("discordGatewayTarget", () => {
  beforeEach(() => {
    process.env.PUBLIC_API_BASE_URL = "https://yed.example.com";
    delete process.env.QSTASH_WORKER_BASE_URL;
    delete process.env.VERCEL;
    delete process.env.RAILWAY_ENVIRONMENT;
    delete process.env.RAILWAY_PUBLIC_DOMAIN;
  });

  afterEach(() => {
    process.env = { ...saved };
  });

  it("points the schedule at the gateway route and the forwarding URL at the webhook", () => {
    assert.deepEqual(discordGatewayTarget(), {
      gatewayUrl: `https://yed.example.com${DISCORD_GATEWAY_PATH}`,
      webhookUrl: `https://yed.example.com${DISCORD_WEBHOOK_PATH}`,
    });
  });

  it("returns null when no public origin is set", () => {
    delete process.env.PUBLIC_API_BASE_URL;
    assert.equal(discordGatewayTarget(), null);
  });
});

describe("gateway cadence", () => {
  it("runs the listener longer than the schedule interval, so listeners overlap", () => {
    // "*/9 * * * *" runs every 9 minutes; each listener holds for 10.
    assert.equal(DISCORD_GATEWAY_CRON, "*/9 * * * *");
    assert.ok(DISCORD_LISTENER_MS > 9 * 60_000);
  });
});
