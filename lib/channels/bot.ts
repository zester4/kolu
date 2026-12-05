import "server-only";

import { createSlackAdapter } from "@chat-adapter/slack";
import { createRedisState } from "@chat-adapter/state-redis";
import { createTelegramAdapter } from "@chat-adapter/telegram";
import { Chat } from "chat";
import { and, eq, isNull } from "drizzle-orm";
import {
  consumeChannelLinkCode,
  findChannelConnection,
  issueChannelLinkCode,
  type ChannelProvider,
  updateChannelThread,
} from "@/lib/channels/connections";
import { CHANNEL_LINK_CODE_TTL_MS } from "@/lib/channels/link-code";
import { getProvider } from "@/lib/channels/status";
import { db } from "@/lib/db/queries";
import { channelConnection, chat, user } from "@/lib/db/schema";
import { generateUUID } from "@/lib/utils";

const redisUrl = process.env.REDIS_URL;
if (!redisUrl) {
  throw new Error("REDIS_URL is required for channel adapters");
}

const state = createRedisState({ url: redisUrl });

const slack = createSlackAdapter({
  botToken: process.env.SLACK_BOT_TOKEN!,
  signingSecret: process.env.SLACK_SIGNING_SECRET!,
});

const telegram = createTelegramAdapter({
  botToken: process.env.TELEGRAM_BOT_TOKEN!,
});

export const channelBot = new Chat({
  adapters: {
    slack,
    telegram,
  },
  state,
});

async function handleChannelMessage(
  thread: { id: string; post: (text: string) => Promise<void> },
  incoming: { text: string; user: { id: string } },
  channel: ChannelProvider,
  onStage: (stage: string) => void
) {
  onStage("lookup-connection");
  const connection = await findChannelConnection({
    externalTenantId: thread.id.split(":")[1] ?? "",
    externalUserId: incoming.user.id,
    provider: channel,
  });

  if (connection) {
    onStage("update-thread");
    await updateChannelThread({
      chatId: connection.chatId,
      connectionId: connection.id,
      threadId: thread.id,
    });
    // Existing connection path continues...
    return;
  }

  onStage("parse-link-code");
  const codeMatch = incoming.text.match(/\b(\d{12})\b/);
  if (!codeMatch) {
    await thread.post(
      "Send me a 12-digit linking code from the Kolu app to connect this channel."
    );
    return;
  }

  onStage("consume-code");
  const result = await consumeChannelLinkCode({
    code: codeMatch[1],
    externalTenantId: thread.id.split(":")[1] ?? "",
    externalUserId: incoming.user.id,
    provider: channel,
    threadId: thread.id,
  });

  if (result.status === "linked") {
    await thread.post("Linked! You can now receive updates here.");
  } else if (result.status === "already_linked") {
    await thread.post("This account is already linked.");
  } else if (result.status === "rate_limited") {
    await thread.post("Too many attempts. Please wait a bit and try again.");
  } else {
    await thread.post("That code is invalid or expired. Generate a new one in the app.");
  }
}

channelBot.onDirectMessage(async (thread, incoming, channel) => {
  let stage = "initialize";
  try {
    await handleChannelMessage(thread, incoming, channel, (nextStage) => {
      stage = nextStage;
    });
  } catch (error) {
    // Drizzle wraps driver errors: the Postgres code (e.g. 42P10, 42703) lives
    // on `error.cause`, not on the wrapper. Read both so logs show the real cause.
    const cause =
      error instanceof Error && error.cause instanceof Error
        ? error.cause
        : undefined;
    const errorDetails =
      error instanceof Error
        ? {
            causeMessage: cause?.message.slice(0, 300),
            errorCode:
              "code" in error && typeof error.code === "string"
                ? error.code
                : cause && "code" in cause && typeof cause.code === "string"
                  ? cause.code
                  : undefined,
            errorMessage: error.message.slice(0, 600),
            errorName: error.name,
            errorStack: error.stack?.split("\n").slice(0, 6).join("\n"),
          }
        : {
            errorMessage: String(error).slice(0, 600),
            errorName: "UnknownError",
          };
    console.error("[channels] inbound handler failed", {
      ...errorDetails,
      provider: getProvider(thread.id),
      stage,
      threadId: thread.id,
    });
    try {
      await thread.post("Something went wrong on my side. Please try again in a moment.");
    } catch {
      // ignore secondary failures
    }
  }
});
