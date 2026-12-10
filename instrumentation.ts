import { OpenTelemetry } from "@ai-sdk/otel";
import { registerOTel } from "@vercel/otel";
import { registerTelemetry } from "ai";

// Tracing stays on, and the recurring QStash schedules are created on startup so a
// deploy never waits for someone to create them by hand.
export async function register() {
  registerOTel({ serviceName: "yed" });
  registerTelemetry(new OpenTelemetry());
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }
  // Both recurring jobs are created here, so a deploy needs no manual step.
  const { ensureDailyCheckFromEnv } = await import("@/lib/agent-runs/schedule");
  const { ensureWatchdogFromEnv } = await import(
    "@/lib/missions/watchdog-schedule"
  );
  await Promise.all([ensureDailyCheckFromEnv(), ensureWatchdogFromEnv()]);
}
