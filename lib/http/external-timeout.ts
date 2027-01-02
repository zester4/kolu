// Shared timeout for outbound HTTP calls that otherwise wait forever.
// EXTERNAL_FETCH_TIMEOUT_MS overrides the default. A timeout is an unknown
// outcome: the remote side may already have accepted the request.

export const DEFAULT_EXTERNAL_FETCH_TIMEOUT_MS = 15_000;

export function externalFetchTimeoutMs(
  env: Record<string, string | undefined> = process.env
): number {
  const raw = env.EXTERNAL_FETCH_TIMEOUT_MS?.trim();
  if (!raw) {
    return DEFAULT_EXTERNAL_FETCH_TIMEOUT_MS;
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_EXTERNAL_FETCH_TIMEOUT_MS;
  }
  return Math.floor(parsed);
}

export function timeoutSignal(
  existing?: AbortSignal | null,
  timeoutMs = externalFetchTimeoutMs()
): AbortSignal {
  const timeout = AbortSignal.timeout(timeoutMs);
  if (!existing) {
    return timeout;
  }
  return AbortSignal.any([existing, timeout]);
}

export function withFetchTimeout(
  init?: RequestInit,
  timeoutMs = externalFetchTimeoutMs()
): RequestInit {
  return {
    ...init,
    signal: timeoutSignal(init?.signal, timeoutMs),
  };
}

export function isUnknownExternalOutcome(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  const name = "name" in error ? String(error.name) : "";
  if (name === "TimeoutError" || name === "AbortError") {
    return true;
  }
  const message =
    error instanceof Error ? error.message.toLowerCase() : String(error);
  return (
    message.includes("timed out") ||
    message.includes("timeout") ||
    message.includes("aborted") ||
    message.includes("network")
  );
}
