import "server-only";

import {
  DISCORD_RATE_LIMIT_RETRIES,
  discordRetryAfterMs,
} from "@/lib/channels/discord-rate-limit";
import { withFetchTimeout } from "@/lib/http/external-timeout";

const DISCORD_API_BASE = "https://discord.com/api/v10";

export function discordApiBase(
  env: Record<string, string | undefined> = process.env
): string {
  const configured = env.DISCORD_API_URL?.trim();
  return (configured || DISCORD_API_BASE).replace(/\/$/, "");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export async function discordApiFetch(
  path: string,
  init: RequestInit & { token?: string } = {}
): Promise<Response> {
  const token = init.token ?? process.env.DISCORD_BOT_TOKEN;
  if (!token) {
    throw new Error("DISCORD_BOT_TOKEN is not configured");
  }
  const { token: _ignored, ...requestInit } = init;
  let last: Response | undefined;
  for (let attempt = 0; attempt <= DISCORD_RATE_LIMIT_RETRIES; attempt += 1) {
    // Discord rate limits are retried in order, waiting the server's delay.
    // biome-ignore lint/performance/noAwaitInLoops: retry after Discord's retry-after
    const response = await fetch(
      `${discordApiBase()}${path}`,
      withFetchTimeout({
        ...requestInit,
        headers: {
          authorization: `Bot ${token}`,
          ...(requestInit.body && !(requestInit.body instanceof FormData)
            ? { "content-type": "application/json" }
            : {}),
          ...requestInit.headers,
        },
      })
    );
    last = response;
    if (response.status !== 429 || attempt === DISCORD_RATE_LIMIT_RETRIES) {
      return response;
    }
    const body = (await response
      .clone()
      .json()
      .catch(() => null)) as unknown;
    const waitMs =
      discordRetryAfterMs({
        body,
        headers: response.headers,
        status: 429,
      }) ?? 1000;
    await sleep(waitMs);
  }
  if (!last) {
    throw new Error("Discord API request failed");
  }
  return last;
}

type DiscordFileUpload = {
  data: Buffer | Blob | ArrayBuffer;
  filename: string;
  mimeType?: string;
};

type DiscordAdapterHttp = {
  apiBaseUrl?: string;
  discordFetch?: (
    path: string,
    method: string,
    body?: unknown
  ) => Promise<Response>;
  discordInteractionFetch?: (
    path: string,
    method: string,
    body?: unknown
  ) => Promise<Response>;
  discordInteractionFetchWithFiles?: (
    path: string,
    method: string,
    payload: unknown,
    files: DiscordFileUpload[]
  ) => Promise<Response>;
  postMessageWithFiles?: (
    channelId: string,
    threadId: string,
    payload: unknown,
    files: DiscordFileUpload[]
  ) => Promise<{ id: string; raw: unknown; threadId: string }>;
  resolveBotToken?: () => Promise<string>;
};

function discordFileForm(
  payload: unknown,
  files: DiscordFileUpload[]
): FormData {
  const formData = new FormData();
  formData.append("payload_json", JSON.stringify(payload));
  for (const [index, file] of files.entries()) {
    const bytes =
      file.data instanceof Blob
        ? file.data
        : new Blob([
            file.data instanceof ArrayBuffer
              ? file.data
              : new Uint8Array(file.data),
          ]);
    formData.append(`files[${index}]`, bytes, file.filename);
  }
  return formData;
}

// The Chat SDK Discord adapter calls fetch with no timeout and does not retry
// 429. Point its HTTP helpers at the shared timeout and Retry-After path.
export function installDiscordHttpGuards(adapter: object): void {
  const target = adapter as DiscordAdapterHttp;
  const send = async (path: string, method: string, body?: unknown) => {
    const token = target.resolveBotToken
      ? await target.resolveBotToken()
      : process.env.DISCORD_BOT_TOKEN;
    const response = await discordApiFetch(path, {
      body: body === undefined ? undefined : JSON.stringify(body),
      method,
      token,
    });
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Discord API error: ${response.status} ${errorText}`);
    }
    return response;
  };
  target.discordFetch = send;
  target.discordInteractionFetch = send;
  target.discordInteractionFetchWithFiles = async (
    path,
    method,
    payload,
    files
  ) => {
    const token = target.resolveBotToken
      ? await target.resolveBotToken()
      : process.env.DISCORD_BOT_TOKEN;
    const response = await discordApiFetch(path, {
      body: discordFileForm(payload, files),
      method,
      token,
    });
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Discord API error: ${response.status} ${errorText}`);
    }
    return response;
  };
  target.postMessageWithFiles = async (channelId, threadId, payload, files) => {
    const token = target.resolveBotToken
      ? await target.resolveBotToken()
      : process.env.DISCORD_BOT_TOKEN;
    const response = await discordApiFetch(`/channels/${channelId}/messages`, {
      body: discordFileForm(payload, files),
      method: "POST",
      token,
    });
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Discord API error: ${response.status} ${errorText}`);
    }
    const result = (await response.json()) as { id: string };
    return { id: result.id, raw: result, threadId };
  };
}
