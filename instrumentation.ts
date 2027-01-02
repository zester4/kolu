import { OpenTelemetry } from "@ai-sdk/otel";
import { registerOTel } from "@vercel/otel";
import { registerTelemetry } from "ai";

// Tracing stays on, and the recurring schedules (daily check, monthly number billing)
// are created on startup so a deploy does not wait for someone to create them by hand.
export async function register() {
  registerOTel({ serviceName: "yed" });
  registerTelemetry(new OpenTelemetry());
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }
  const { logQstashTargetHosts } = await import("@/lib/qstash/boot-hosts");
  logQstashTargetHosts();
  const { workflowRunsOnThisHost } = await import(
    "@/lib/workflows/world-guard"
  );
  if (!workflowRunsOnThisHost()) {
    console.error(
      "[workflow] this host is not the Vercel Workflow runtime. Chat, event, and recipe starts must land on PUBLIC_API_BASE_URL. Local World is refused here."
    );
  }
  const { getChannelStatus } = await import("@/lib/channels/status");
  await getChannelStatus().catch(() => undefined);
  const { healApprovedApprovals } = await import("@/lib/approvals/heal");
  await healApprovedApprovals().catch(() => undefined);
  const { canRegisterQstashSchedules } = await import("@/lib/qstash/origin");
  if (!canRegisterQstashSchedules()) {
    console.warn(
      "[qstash] skipping schedule registration because this is not a production deployment"
    );
    const { startDiscordGatewayFromBoot } = await import(
      "@/lib/channels/discord-gateway"
    );
    await startDiscordGatewayFromBoot();
    return;
  }
  const { ensureDailyCheckFromEnv } = await import("@/lib/agent-runs/schedule");
  await ensureDailyCheckFromEnv();
  const { ensureNumberBillingFromEnv } = await import(
    "@/lib/voice/number-billing-schedule"
  );
  await ensureNumberBillingFromEnv();
  const { ensureAutopilotFromEnv } = await import("@/lib/autopilot/schedule");
  await ensureAutopilotFromEnv();
  const { ensureWatchdogFromEnv } = await import(
    "@/lib/missions/watchdog-schedule"
  );
  await ensureWatchdogFromEnv();
  const { ensureRecipeTickFromEnv } = await import(
    "@/lib/recipes/tick-schedule"
  );
  await ensureRecipeTickFromEnv();
  const { ensureMemoryMaintainFromEnv } = await import("@/lib/memory/schedule");
  await ensureMemoryMaintainFromEnv();
  const { ensureAccountPurgeFromEnv } = await import("@/lib/account/schedule");
  await ensureAccountPurgeFromEnv();
  const { ensureChargeRetryFromEnv } = await import(
    "@/lib/billing/charge-retry-schedule"
  );
  await ensureChargeRetryFromEnv();
  const { startDiscordGatewayFromBoot } = await import(
    "@/lib/channels/discord-gateway"
  );
  await startDiscordGatewayFromBoot();
  const { retargetTimerCallbackSchedules } = await import(
    "@/lib/timers/service"
  );
  try {
    await retargetTimerCallbackSchedules();
  } catch (error) {
    console.error(
      "[timers] could not retarget callback schedules",
      error instanceof Error ? error.message : error
    );
  }
}
