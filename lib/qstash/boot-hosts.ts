import {
  configuredQstashWorkerOrigin,
  productionOrigin,
} from "@/lib/qstash/origin";

// The previous Vercel project host. That account is blocked, so a schedule
// still pointing at it would fail without a log line naming the cause.
export const BLOCKED_QSTASH_HOSTS = ["kolu-sandy.vercel.app"] as const;

export function hostnameOfOrigin(origin: string): string | null {
  try {
    return new URL(origin).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function isBlockedQstashHost(origin: string | null): boolean {
  if (!origin) {
    return false;
  }
  const host = hostnameOfOrigin(origin);
  return Boolean(
    host && (BLOCKED_QSTASH_HOSTS as readonly string[]).includes(host)
  );
}

export function qstashBootHostReport(): {
  blocked: string[];
  primary: string | null;
  worker: string | null;
} {
  const primary = productionOrigin();
  const worker = configuredQstashWorkerOrigin();
  const blocked = [primary, worker].filter((origin): origin is string =>
    isBlockedQstashHost(origin)
  );
  return { blocked, primary, worker };
}

export function logQstashTargetHosts(): void {
  const report = qstashBootHostReport();
  console.info("[qstash] target hosts", {
    primary: report.primary,
    worker: report.worker,
  });
  if (!report.primary) {
    console.error(
      "[qstash] PUBLIC_API_BASE_URL is missing or is not a public https origin. Event and recipe workflow starts have nowhere safe to land."
    );
  }
  for (const origin of report.blocked) {
    console.error(
      `[qstash] refusing silent use of blocked host ${origin}. Point PUBLIC_API_BASE_URL and QSTASH_WORKER_BASE_URL at the current Vercel and Railway origins.`
    );
  }
}
