import "server-only";

import { createClient } from "redis";
import {
  type DiscordDedupeStore,
  discordMessageDedupeKey,
} from "@/lib/channels/discord-dedupe";
import {
  DISCORD_GATEWAY_LOCK_KEY,
  type DiscordGatewayLockStore,
} from "@/lib/channels/discord-lock";

let client: ReturnType<typeof createClient> | null = null;

function getRedis() {
  if (!client && process.env.REDIS_URL) {
    client = createClient({ url: process.env.REDIS_URL });
    client.on("error", () => undefined);
    client.connect().catch(() => {
      client = null;
    });
  }
  return client;
}

async function redisReady() {
  const redis = getRedis();
  if (!redis) {
    return null;
  }
  if (!redis.isOpen) {
    await redis.connect();
  }
  return redis;
}

export function createRedisDiscordGatewayLockStore(): DiscordGatewayLockStore {
  return {
    async acquire(owner, ttlMs) {
      const redis = await redisReady();
      if (!redis) {
        return false;
      }
      const result = await redis.set(DISCORD_GATEWAY_LOCK_KEY, owner, {
        NX: true,
        PX: ttlMs,
      });
      if (result === "OK") {
        return true;
      }
      const current = await redis.get(DISCORD_GATEWAY_LOCK_KEY);
      if (current !== owner) {
        return false;
      }
      await redis.pExpire(DISCORD_GATEWAY_LOCK_KEY, ttlMs);
      return true;
    },
    async refresh(owner, ttlMs) {
      const redis = await redisReady();
      if (!redis) {
        return false;
      }
      const current = await redis.get(DISCORD_GATEWAY_LOCK_KEY);
      if (current !== owner) {
        return false;
      }
      await redis.pExpire(DISCORD_GATEWAY_LOCK_KEY, ttlMs);
      return true;
    },
    async release(owner) {
      const redis = await redisReady();
      if (!redis) {
        return;
      }
      const current = await redis.get(DISCORD_GATEWAY_LOCK_KEY);
      if (current === owner) {
        await redis.del(DISCORD_GATEWAY_LOCK_KEY);
      }
    },
  };
}

export function createRedisDiscordDedupeStore(): DiscordDedupeStore {
  return {
    async claim(messageId, ttlMs) {
      const redis = await redisReady();
      if (!redis) {
        return true;
      }
      const result = await redis.set(discordMessageDedupeKey(messageId), "1", {
        NX: true,
        PX: ttlMs,
      });
      return result === "OK";
    },
  };
}
