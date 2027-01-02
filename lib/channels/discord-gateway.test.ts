import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  DISCORD_GATEWAY_CRON,
  DISCORD_GATEWAY_PATH,
  DISCORD_LISTENER_MS,
  DISCORD_WEBHOOK_PATH,
  discordGatewayFallbackTarget,
  discordGatewayQstashEnabled,
  discordWebhookUrl,
  runDiscordGatewayLeaderLoop,
  shouldRunPersistentDiscordGateway,
  stopDiscordGatewayListener,
} from "@/lib/channels/discord-gateway";
import {
  createMemoryDiscordGatewayLockStore,
  DISCORD_GATEWAY_LOCK_TTL_MS,
} from "@/lib/channels/discord-lock";

const saved = { ...process.env };

describe("discordWebhookUrl", () => {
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

  it("forwards Gateway events to the Vercel webhook, not the worker origin", () => {
    process.env.QSTASH_WORKER_BASE_URL = "https://yed-worker.up.railway.app";
    process.env.RAILWAY_PUBLIC_DOMAIN = "yed-worker.up.railway.app";
    assert.equal(
      discordWebhookUrl(),
      `https://yed.example.com${DISCORD_WEBHOOK_PATH}`
    );
    assert.deepEqual(discordGatewayFallbackTarget(), {
      gatewayUrl: `https://yed-worker.up.railway.app${DISCORD_GATEWAY_PATH}`,
      webhookUrl: `https://yed.example.com${DISCORD_WEBHOOK_PATH}`,
    });
  });

  it("returns null when no public origin is set", () => {
    delete process.env.PUBLIC_API_BASE_URL;
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    assert.equal(discordWebhookUrl(), null);
  });
});

describe("persistent Gateway host", () => {
  beforeEach(() => {
    process.env.PUBLIC_API_BASE_URL = "https://yed.example.com";
    process.env.DISCORD_APPLICATION_ID = "1";
    process.env.DISCORD_BOT_TOKEN = "token";
    process.env.DISCORD_PUBLIC_KEY = "key";
    process.env.REDIS_URL = "redis://localhost:6379";
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    delete process.env.RAILWAY_ENVIRONMENT;
    delete process.env.DISCORD_GATEWAY_PERSISTENT;
  });

  afterEach(() => {
    process.env = { ...saved };
  });

  it("runs on Railway and stays off Vercel", () => {
    const ready = {
      DISCORD_APPLICATION_ID: "1",
      DISCORD_BOT_TOKEN: "token",
      DISCORD_PUBLIC_KEY: "key",
      NEXT_RUNTIME: "nodejs",
      PUBLIC_API_BASE_URL: "https://yed.example.com",
      REDIS_URL: "redis://localhost:6379",
    };
    assert.equal(
      shouldRunPersistentDiscordGateway({
        ...ready,
        RAILWAY_ENVIRONMENT: "production",
      }),
      true
    );
    assert.equal(
      shouldRunPersistentDiscordGateway({ ...ready, VERCEL: "1" }),
      false
    );
  });

  it("never starts the persistent loop on Vercel, build, edge, or tests", () => {
    const ready = {
      DISCORD_APPLICATION_ID: "1",
      DISCORD_BOT_TOKEN: "token",
      DISCORD_PUBLIC_KEY: "key",
      NEXT_RUNTIME: "nodejs",
      PUBLIC_API_BASE_URL: "https://yed.example.com",
      RAILWAY_ENVIRONMENT: "production",
      REDIS_URL: "redis://localhost:6379",
    };
    assert.equal(shouldRunPersistentDiscordGateway(ready), true);
    assert.equal(
      shouldRunPersistentDiscordGateway({ ...ready, VERCEL: "1" }),
      false
    );
    assert.equal(
      shouldRunPersistentDiscordGateway({
        ...ready,
        RAILWAY_ENVIRONMENT: "production",
        VERCEL: "1",
      }),
      false
    );
    assert.equal(
      shouldRunPersistentDiscordGateway({ ...ready, NEXT_RUNTIME: "edge" }),
      false
    );
    assert.equal(
      shouldRunPersistentDiscordGateway({
        ...ready,
        NEXT_PHASE: "phase-production-build",
      }),
      false
    );
    assert.equal(
      shouldRunPersistentDiscordGateway({
        ...ready,
        NODE_TEST_CONTEXT: "child",
      }),
      false
    );
    assert.equal(
      shouldRunPersistentDiscordGateway({
        ...ready,
        RAILWAY_ENVIRONMENT: undefined,
      }),
      false
    );
    assert.equal(
      shouldRunPersistentDiscordGateway({
        ...ready,
        DISCORD_GATEWAY_PERSISTENT: "1",
        RAILWAY_ENVIRONMENT: undefined,
      }),
      true
    );
  });

  it("keeps the QStash listener behind an explicit flag", () => {
    assert.equal(discordGatewayQstashEnabled({}), false);
    assert.equal(
      discordGatewayQstashEnabled({ DISCORD_GATEWAY_QSTASH: "1" }),
      true
    );
  });

  it("keeps the fallback listener inside the 300-second Hobby limit", () => {
    assert.equal(DISCORD_LISTENER_MS, 280_000);
    assert.equal(DISCORD_GATEWAY_CRON, "*/4 * * * *");
    assert.ok(DISCORD_LISTENER_MS < 300_000);
    assert.ok(DISCORD_LISTENER_MS > 4 * 60_000);
  });
});

describe("leader lock", () => {
  it("lets only one owner hold the Gateway", async () => {
    let now = 1000;
    const store = createMemoryDiscordGatewayLockStore(() => now);
    assert.equal(
      await store.acquire("replica-a", DISCORD_GATEWAY_LOCK_TTL_MS),
      true
    );
    assert.equal(
      await store.acquire("replica-b", DISCORD_GATEWAY_LOCK_TTL_MS),
      false
    );
    assert.equal(
      await store.refresh("replica-a", DISCORD_GATEWAY_LOCK_TTL_MS),
      true
    );
    await store.release("replica-a");
    assert.equal(
      await store.acquire("replica-b", DISCORD_GATEWAY_LOCK_TTL_MS),
      true
    );
    now += DISCORD_GATEWAY_LOCK_TTL_MS + 1;
    assert.equal(
      await store.acquire("replica-a", DISCORD_GATEWAY_LOCK_TTL_MS),
      true
    );
  });

  it("releases the leader lock when the process is asked to stop", async () => {
    process.env.PUBLIC_API_BASE_URL = "https://yed.example.com";
    const store = createMemoryDiscordGatewayLockStore();
    const loop = runDiscordGatewayLeaderLoop(store);
    await new Promise((resolve) => {
      setTimeout(resolve, 20);
    });
    await stopDiscordGatewayListener();
    await Promise.race([
      loop,
      new Promise((_, reject) => {
        setTimeout(() => reject(new Error("leader loop did not stop")), 1000);
      }),
    ]);
    assert.equal(
      await store.acquire("replica-b", DISCORD_GATEWAY_LOCK_TTL_MS),
      true
    );
  });
});
