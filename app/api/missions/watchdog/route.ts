import { requeueStaleTriggerEvents } from "@/lib/agent-events/service";
import { sweepFollowups } from "@/lib/followups/sweep";
import { runMissionWatchdog } from "@/lib/missions/watchdog";
import { verifyQStashAppRouter } from "@/lib/qstash/verify";
import { recoverStaleRecipeRunsOnWorkflowHost } from "@/lib/recipes/dispatch";

// Called hourly by QStash. verifyQStashAppRouter rejects any request whose
// signature does not match. The same tick also re-queues agent events that
// stopped moving, so a lost event is retried within the hour, and recovers
// follow-ups that never queued or got stuck.
export const maxDuration = 300;

async function runSweep<T>(
  name: string,
  sweep: () => Promise<T>
): Promise<{ error?: string; ok: boolean; result?: T }> {
  try {
    const result = await sweep();
    console.info("[watchdog] sweep finished", { name, result });
    return { ok: true, result };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("[watchdog] sweep failed", { error: message, name });
    return { error: message, ok: false };
  }
}

async function handler(): Promise<Response> {
  const missions = await runSweep("missions", () => runMissionWatchdog());
  const events = await runSweep("events", () => requeueStaleTriggerEvents());
  const followups = await runSweep("followups", () => sweepFollowups());
  const recipes = await runSweep("recipes", () =>
    recoverStaleRecipeRunsOnWorkflowHost()
  );
  const approvalDeliveries = await runSweep("approval-deliveries", async () => {
    const { retryFailedApprovalDeliveries } = await import(
      "@/lib/approvals/deliver"
    );
    return retryFailedApprovalDeliveries();
  });
  const healedApprovals = await runSweep("approval-heal", async () => {
    const { healApprovedApprovals } = await import("@/lib/approvals/heal");
    return healApprovedApprovals();
  });
  return Response.json({
    approvalDeliveries,
    events,
    followups,
    healedApprovals,
    missions,
    recipes,
  });
}

export const POST = verifyQStashAppRouter(handler);
