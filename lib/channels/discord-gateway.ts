import "server-only";

import { randomUUID } from "node:crypto";
import { Client } from "@upstash/qstash";
import {
  DISCORD_GATEWAY_LOCK_REFRESH_MS,
  DISCORD_GATEWAY_LOCK_TTL_MS,
  type DiscordGatewayLockStore,
} from "@/lib/channels/discord-lock";
import { discordConfigured } from "@/lib/channels/providers";
import {
  canRegisterQstashSchedules,
  productionOrigin,
  qstashCallbackOrigin,
} from "@/lib/qstash/origin";
import {
  deleteSchedulesForPath,
  reconcilePathSchedule,
} from "@/lib/qstash/schedules";
import { isRailwayHost, isVercelHost } from "@/lib/workflows/world-guard";

// Discord sends regular messages and reactions only over a persistent Gateway
// WebSocket. Railway is a long-running Node server, so the listener lives there
// and forwards events to the Vercel webhook. The QStash 280-second listener is
// only a fallback behind DISCORD_GATEWAY_QSTASH. It finishes inside the
// 300-second Hobby maxDuration, and the 4-minute cron overlaps the next slice.
export const DISCORD_GATEWAY_PATH = "/api/discord/gateway";
export const DISCORD_WEBHOOK_PATH = "/api/webhooks/discord";
export const DISCORD_GATEWAY_CRON = "*/4 * * * *";
export const DISCORD_LISTENER_MS = 280_000;
// Stay under Node's 24.8-day setTimeout cap; the leader loop reconnects after.
export const DISCORD_PERSISTENT_SLICE_MS = 6 * 60 * 60 * 1000;

type EnvMap = Record<string, string | undefined>;

export function discordGatewayQstashEnabled(
  env: EnvMap = process.env
): boolean {
  const raw = env.DISCORD_GATEWAY_QSTASH?.trim().toLowerCase();
  return raw === "1" || raw === "true";
}

export function discordWebhookUrl(env: EnvMap = process.env): string | null {
  const origin =
    productionOrigin() ??
    (env.PUBLIC_API_BASE_URL
      ? env.PUBLIC_API_BASE_URL.replace(/\/$/, "")
      : null);
  if (!origin) {
    return null;
  }
  return `${origin}${DISCORD_WEBHOOK_PATH}`;
}

export function discordGatewayFallbackTarget(env: EnvMap = process.env): {
  gatewayUrl: string;
  webhookUrl: string;
} | null {
  const webhookUrl = discordWebhookUrl(env);
  const gatewayOrigin = qstashCallbackOrigin() ?? productionOrigin();
  if (!(webhookUrl && gatewayOrigin)) {
    return null;
  }
  return {
    gatewayUrl: `${gatewayOrigin}${DISCORD_GATEWAY_PATH}`,
    webhookUrl,
  };
}

function discordGatewayPersistentFlag(env: EnvMap): "on" | "off" | "unset" {
  const raw = env.DISCORD_GATEWAY_PERSISTENT?.trim().toLowerCase();
  if (raw === "0" || raw === "false") {
    return "off";
  }
  if (raw === "1" || raw === "true") {
    return "on";
  }
  return "unset";
}

function isDiscordGatewayTestRun(env: EnvMap): boolean {
  return Boolean(
    env.PLAYWRIGHT === "True" ||
      env.NODE_TEST_CONTEXT ||
      env.npm_lifecycle_event === "test" ||
      env.npm_lifecycle_event?.startsWith("test:")
  );
}

// Persistent Gateway belongs on Railway only. Vercel, the production build,
// the edge runtime, and tests never start this loop. Local `next start` can
// opt in with DISCORD_GATEWAY_PERSISTENT=1.
export function shouldRunPersistentDiscordGateway(
  env: EnvMap = process.env
): boolean {
  if (!discordConfigured(env) || !env.REDIS_URL) {
    return false;
  }
  if (env.NEXT_RUNTIME && env.NEXT_RUNTIME !== "nodejs") {
    return false;
  }
  if (env.NEXT_PHASE === "phase-production-build") {
    return false;
  }
  if (isDiscordGatewayTestRun(env)) {
    return false;
  }
  if (env.VERCEL || isVercelHost(env)) {
    return false;
  }
  const flag = discordGatewayPersistentFlag(env);
  if (flag === "off") {
    return false;
  }
  if (flag === "on") {
    return Boolean(discordWebhookUrl(env) || env.NODE_ENV !== "production");
  }
  if (!env.RAILWAY_ENVIRONMENT && !isRailwayHost(env)) {
    return false;
  }
  return Boolean(discordWebhookUrl(env));
}

export async function ensureDiscordGatewaySchedule(): Promise<
  { created: boolean; scheduleId: string } | { skipped: string }
> {
  const token = process.env.QSTASH_TOKEN;
  if (!token) {
    throw new Error("QSTASH_TOKEN is not configured");
  }
  if (!canRegisterQstashSchedules()) {
    return { skipped: "preview deploys do not register QStash schedules" };
  }
  const client = new Client({ token });
  if (!discordGatewayQstashEnabled()) {
    await deleteSchedulesForPath(client, DISCORD_GATEWAY_PATH);
    return { skipped: "persistent Gateway listener is the default" };
  }
  const target = discordGatewayFallbackTarget();
  if (!target) {
    throw new Error("No public origin is configured for the Discord gateway");
  }
  return await reconcilePathSchedule({
    client,
    cron: DISCORD_GATEWAY_CRON,
    destination: target.gatewayUrl,
    requireCronMatch: true,
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function holdGatewaySlice(input: {
  abortSignal: AbortSignal;
  durationMs: number;
  webhookUrl: string;
}): Promise<void> {
  const { channelBot } = await import("@/lib/channels/bot");
  await channelBot.initialize();
  const discord = channelBot.getAdapter("discord");
  if (!discord) {
    throw new Error("Discord is not configured on this deployment.");
  }
  await new Promise<void>((resolve, reject) => {
    discord
      .startGatewayListener(
        {
          waitUntil: (task) => {
            Promise.resolve(task).then(() => {
              resolve();
            }, reject);
          },
        },
        input.durationMs,
        input.abortSignal,
        input.webhookUrl
      )
      .catch(reject);
  });
}

export async function runDiscordGatewayFallbackListener(): Promise<Response> {
  const webhookUrl = discordWebhookUrl();
  if (!webhookUrl) {
    return Response.json(
      {
        error:
          "PUBLIC_API_BASE_URL is missing, so Gateway events have nowhere to go.",
      },
      { status: 503 }
    );
  }
  console.info("[discord-gateway] fallback listener started", {
    durationMs: DISCORD_LISTENER_MS,
  });
  const { channelBot } = await import("@/lib/channels/bot");
  await channelBot.initialize();
  const discord = channelBot.getAdapter("discord");
  if (!discord) {
    return Response.json(
      { error: "Discord is not configured on this deployment." },
      { status: 503 }
    );
  }
  const { after } = await import("next/server");
  return await discord.startGatewayListener(
    { waitUntil: (task) => after(() => task) },
    DISCORD_LISTENER_MS,
    undefined,
    webhookUrl
  );
}

let leaderHalt: AbortController | null = null;
let sliceAbort: AbortController | null = null;
let leaderOwner: string | null = null;
let leaderStore: DiscordGatewayLockStore | null = null;
let shutdownInstalled = false;

export async function stopDiscordGatewayListener(): Promise<void> {
  leaderHalt?.abort();
  sliceAbort?.abort();
  if (leaderStore && leaderOwner) {
    await leaderStore.release(leaderOwner);
  }
}

function installDiscordGatewayShutdown(): void {
  if (shutdownInstalled) {
    return;
  }
  shutdownInstalled = true;
  const stop = () => {
    stopDiscordGatewayListener().catch((error: unknown) => {
      console.error("[discord-gateway] shutdown failed", {
        errorName: error instanceof Error ? error.name : "UnknownError",
      });
    });
  };
  process.once("SIGTERM", stop);
  process.once("SIGINT", stop);
}

export async function runDiscordGatewayLeaderLoop(
  store: DiscordGatewayLockStore
): Promise<void> {
  const owner = randomUUID();
  const webhookUrl = discordWebhookUrl();
  if (!webhookUrl) {
    console.error(
      "[discord-gateway] PUBLIC_API_BASE_URL is missing; persistent listener not started"
    );
    return;
  }

  const halt = new AbortController();
  leaderHalt = halt;
  leaderOwner = owner;
  leaderStore = store;
  installDiscordGatewayShutdown();
  while (!halt.signal.aborted) {
    // The leader loop is sequential on purpose: one Gateway session at a time.
    // biome-ignore lint/performance/noAwaitInLoops: one Gateway session at a time
    const acquired = await store.acquire(owner, DISCORD_GATEWAY_LOCK_TTL_MS);
    if (!acquired) {
      // Another replica holds the Gateway. Wait and try again.
      await sleep(DISCORD_GATEWAY_LOCK_REFRESH_MS);
      continue;
    }

    const abort = new AbortController();
    sliceAbort = abort;
    const heartbeat = setInterval(() => {
      store
        .refresh(owner, DISCORD_GATEWAY_LOCK_TTL_MS)
        .then((held) => {
          if (!held) {
            abort.abort();
          }
        })
        .catch(() => {
          abort.abort();
        });
    }, DISCORD_GATEWAY_LOCK_REFRESH_MS);

    try {
      console.info("[discord-gateway] listener started", {
        durationMs: DISCORD_PERSISTENT_SLICE_MS,
        mode: "persistent",
      });
      await holdGatewaySlice({
        abortSignal: abort.signal,
        durationMs: DISCORD_PERSISTENT_SLICE_MS,
        webhookUrl,
      });
    } catch (error) {
      console.error("[discord-gateway] listener stopped", {
        errorName: error instanceof Error ? error.name : "UnknownError",
      });
    } finally {
      clearInterval(heartbeat);
      sliceAbort = null;
      await store.release(owner);
    }
    if (halt.signal.aborted) {
      break;
    }
    await sleep(1000);
  }
  if (leaderOwner === owner) {
    leaderOwner = null;
    leaderStore = null;
    leaderHalt = null;
  }
}

export async function startDiscordGatewayFromBoot(): Promise<void> {
  if (
    (process.env.NEXT_RUNTIME && process.env.NEXT_RUNTIME !== "nodejs") ||
    process.env.NEXT_PHASE === "phase-production-build" ||
    isDiscordGatewayTestRun(process.env) ||
    !discordConfigured()
  ) {
    return;
  }
  try {
    const { registerDiscordLinkCommand } = await import(
      "@/lib/channels/discord-commands"
    );
    await registerDiscordLinkCommand();
  } catch (error) {
    console.error("[discord-gateway] slash command registration failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
  }

  try {
    await ensureDiscordGatewaySchedule();
  } catch (error) {
    console.error("[discord-gateway] schedule reconcile failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
  }

  if (!shouldRunPersistentDiscordGateway()) {
    if (
      isVercelHost() &&
      discordConfigured() &&
      !discordGatewayQstashEnabled()
    ) {
      console.warn(
        "[discord-gateway] Vercel cannot hold the Gateway. Run the listener on Railway, or set DISCORD_GATEWAY_QSTASH=1 for the fallback schedule."
      );
    }
    return;
  }

  const { createRedisDiscordGatewayLockStore } = await import(
    "@/lib/channels/discord-redis"
  );
  runDiscordGatewayLeaderLoop(createRedisDiscordGatewayLockStore()).catch(
    (error: unknown) => {
      console.error("[discord-gateway] leader loop stopped", {
        errorName: error instanceof Error ? error.name : "UnknownError",
      });
    }
  );
}

export async function authorizeDiscordGatewayRequest(
  request: Request
): Promise<boolean> {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authorization = request.headers.get("authorization");
  if (cronSecret && authorization === `Bearer ${cronSecret}`) {
    return true;
  }
  const signature = request.headers.get("upstash-signature");
  if (!signature) {
    return false;
  }
  const { verifyQStashSignature } = await import("@/lib/qstash/verify");
  const body = await request.clone().text();
  try {
    await verifyQStashSignature({ body, request, signature });
    return true;
  } catch {
    return false;
  }
}
