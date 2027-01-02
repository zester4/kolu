// Discord returns 429 with Retry-After (seconds) or a JSON retry_after field.
// Cap the wait so a stuck bucket cannot hold a channel turn forever.

export const DISCORD_RATE_LIMIT_MAX_WAIT_MS = 60_000;
export const DISCORD_RATE_LIMIT_RETRIES = 3;

export function discordRetryAfterMs(input: {
  body?: unknown;
  headers?: { get: (name: string) => string | null };
  status: number;
}): number | null {
  if (input.status !== 429) {
    return null;
  }
  const header = input.headers?.get("retry-after");
  const headerSeconds = header ? Number(header) : Number.NaN;
  if (Number.isFinite(headerSeconds) && headerSeconds >= 0) {
    return Math.min(
      DISCORD_RATE_LIMIT_MAX_WAIT_MS,
      Math.ceil(headerSeconds * 1000)
    );
  }
  if (
    input.body &&
    typeof input.body === "object" &&
    "retry_after" in input.body
  ) {
    const retryAfter = Number(
      (input.body as { retry_after: unknown }).retry_after
    );
    if (Number.isFinite(retryAfter) && retryAfter >= 0) {
      return Math.min(
        DISCORD_RATE_LIMIT_MAX_WAIT_MS,
        Math.ceil(retryAfter * 1000)
      );
    }
  }
  return 1000;
}

export function discordErrorStatus(error: unknown): number | null {
  if (!error || typeof error !== "object") {
    return null;
  }
  if ("status" in error && typeof error.status === "number") {
    return error.status;
  }
  if (
    "originalError" in error &&
    error.originalError &&
    typeof error.originalError === "object" &&
    "status" in error.originalError &&
    typeof error.originalError.status === "number"
  ) {
    return error.originalError.status;
  }
  const message = error instanceof Error ? error.message : String(error);
  const match = /\b429\b/.exec(message);
  return match ? 429 : null;
}

export function discordErrorRetryAfterMs(error: unknown): number | null {
  if (discordErrorStatus(error) !== 429) {
    return null;
  }
  if (error && typeof error === "object") {
    if ("retryAfterMs" in error && typeof error.retryAfterMs === "number") {
      return Math.min(DISCORD_RATE_LIMIT_MAX_WAIT_MS, error.retryAfterMs);
    }
    const message = error instanceof Error ? error.message : "";
    const retry = /"retry_after"\s*:\s*([0-9.]+)/.exec(message);
    if (retry?.[1]) {
      return Math.min(
        DISCORD_RATE_LIMIT_MAX_WAIT_MS,
        Math.ceil(Number(retry[1]) * 1000)
      );
    }
  }
  return 1000;
}
