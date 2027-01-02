// biome-ignore-all lint/performance/noAwaitInLoops: durable steps run one at a time by design

import type { WorkflowContext } from "@upstash/workflow";
import { resolveStepBudget } from "@/lib/missions/budget";
import {
  type ApprovalDecision,
  isTerminal,
  type MissionSignal,
  missionApprovalToken,
  missionSignalToken,
  parseMissionRules,
} from "@/lib/missions/rules";
import { isSameMissionRun } from "@/lib/missions/run-id";
import {
  approvalWaitStep,
  beginCycleStep,
  clearanceStep,
  continueMissionStep,
  executeApprovedActionStep,
  expireApprovalStep,
  limitSummaryStep,
  loadMissionStep,
  markWaitingOwnerStep,
  markWaitingStep,
  missionStatusStep,
  notifyStep,
  ownerWaitStateStep,
  readApprovalStep,
  recordApprovalDecisionStep,
  recordEventStep,
  remindApprovalStep,
  runCycleStep,
  setStatusStep,
} from "@/lib/missions/steps";

// One mission is one Upstash Workflow run. The handler runs again from the top
// on every call, and finished steps return their saved results. So every
// decision that depends on the outside world is made inside a step, and the
// step names are generated in the same order each time.
//
// Waits use waitForEvent (a signal, with a timeout) and sleep (quiet hours).
// Pause, resume, rule edits and approvals all send signals, and the database
// status is always re-read after a signal.

// startCycle is set when a long mission continues in a new run.
export type MissionPayload = { missionId: string; startCycle?: number };

// Approval waits remind the owner this many times, then keep waiting without
// another ping. The expiry deadline still ends the wait.
export const MAX_APPROVAL_REMINDER_ROUNDS = 8;

// Upstash allows 1,000 steps per run. A run is continued in a new run before it reaches
// this count, checked between cycles so the cut is always at a clean point.
// MISSION_STEP_BUDGET lowers it for a staging test of the continuation. It is clamped
// so a bad value cannot push a run past the platform limit.
const STEP_BUDGET = resolveStepBudget(process.env.MISSION_STEP_BUDGET);

type Duration = `${bigint}${"m" | "d"}`;

type StepOptions = { retries?: number; retryDelay?: string };

type Flow = {
  run: <T>(
    label: string,
    fn: () => Promise<T>,
    options?: StepOptions
  ) => Promise<T>;
  sleep: (label: string, duration: Duration) => Promise<void>;
  wait: (
    label: string,
    eventId: string,
    timeout: Duration
  ) => Promise<{ eventData: unknown; timeout: boolean }>;
};

// A paused mission looks at its status this often. If a resume signal is lost,
// the run wakes here and sees the change, so it never waits longer than this.
// A paused mission wakes on its resume signal at once. This wait is only a safety net
// for a lost signal, and it is long so a paused mission uses few steps.
const PAUSED_POLL: Duration = "7d";

function minutesDuration(count: number): Duration {
  return `${Math.max(1, Math.floor(count))}m` as Duration;
}

export async function runMission(context: WorkflowContext<MissionPayload>) {
  const { missionId, startCycle } = context.requestPayload;

  let seq = 0;
  const named = (label: string) => {
    seq += 1;
    return `${label}:${seq}`;
  };
  const flow: Flow = {
    run: (label, fn, options) => context.run(named(label), fn, options),
    sleep: (label, duration) => context.sleep(named(label), duration),
    wait: (label, eventId, timeout) =>
      context.waitForEvent(named(label), eventId, { timeout }),
  };

  // Every run records its own start with its run id. The watchdog uses this to
  // tell a run that never began from one that is alive.
  const ownRunId = context.workflowRunId;
  await flow.run("started", () =>
    recordEventStep(missionId, "started", "Mission run began.", {
      runId: ownRunId,
    })
  );

  let cycle = startCycle ?? 1;
  const continueIfNeeded = async () => {
    if (seq < STEP_BUDGET) {
      return false;
    }
    await flow.run("continue", () => continueMissionStep(missionId, cycle), {
      retries: 0,
    });
    return true;
  };
  while (true) {
    if (await continueIfNeeded()) {
      return { missionId, status: "continued" as const };
    }

    const current = await flow.run("load", () => loadMissionStep(missionId));
    if (!current) {
      return { missionId, status: "missing" as const };
    }
    // A run that was replaced (the watchdog started it again) must not keep working.
    if (!isSameMissionRun(current.runId, ownRunId)) {
      return { missionId, status: "superseded" as const };
    }
    if (current.status === "waiting_owner") {
      const rules = parseMissionRules(current.rules);
      const ownerWait = await flow.run("owner-wait-reload", () =>
        ownerWaitStateStep(missionId)
      );
      if (
        ownerWait.pendingApprovals > 0 &&
        ownerWait.cycles >= rules.maxCycles
      ) {
        const summary = await flow.run("limit-summary-reload", () =>
          limitSummaryStep(missionId)
        );
        await flow.run("waiting-owner-notify-reload", () =>
          notifyStep(missionId, `Mission finished. ${summary}`)
        );
      }
      return { missionId, status: "waiting_owner" as const };
    }
    if (isTerminal(current.status)) {
      return { missionId, status: current.status };
    }

    // A pause or quiet hours hold the mission before it plans anything.
    if (
      (await waitUntilClear(flow, missionId, continueIfNeeded)) === "continued"
    ) {
      return { missionId, status: "continued" as const };
    }
    const reloaded = await flow.run("reload", () => loadMissionStep(missionId));
    if (!reloaded) {
      continue;
    }
    if (isTerminal(reloaded.status) || reloaded.status === "waiting_owner") {
      return { missionId, status: reloaded.status };
    }

    const rules = parseMissionRules(reloaded.rules);
    if (cycle > rules.maxCycles) {
      const ownerWait = await flow.run("owner-wait-limit", () =>
        ownerWaitStateStep(missionId)
      );
      if (ownerWait.pendingApprovals > 0) {
        await flow.run("waiting-owner-limit", () =>
          markWaitingOwnerStep(missionId)
        );
        const summary = await flow.run("limit-summary", () =>
          limitSummaryStep(missionId)
        );
        await flow.run("waiting-owner-notify-limit", () =>
          notifyStep(missionId, `Mission finished. ${summary}`)
        );
        return { missionId, status: "waiting_owner" as const };
      }
      const summary = await flow.run("limit-summary", () =>
        limitSummaryStep(missionId)
      );
      return finish(flow, missionId, summary);
    }

    const status = await flow.run("begin", () =>
      beginCycleStep(missionId, cycle, ownRunId)
    );
    if (status === "superseded") {
      return { missionId, status: "superseded" as const };
    }
    if (!status || isTerminal(status) || status === "paused") {
      continue;
    }

    // Mutating tools are recorded under a retry-stable key, and the watchdog
    // restarts a cycle whose run died. A QStash retry of the cycle step would
    // only replay that ledger, so the step itself is not retried.
    const result = await flow.run(
      `cycle-${cycle}`,
      () => runCycleStep(missionId, cycle),
      { retries: 0 }
    );

    // The planner has already marked the mission failed and told the owner. Ending here
    // keeps finish() from overwriting that failure with "completed".
    if (result.stalled) {
      return { missionId, status: "failed" as const };
    }

    // A stalled plan with a retry left: wait, then run the cycle again. A pause or stop during the wait is
    // handled as it is for any wait.
    if (result.retryWaitMinutes !== undefined) {
      const waited = await waitForSignal(
        flow,
        missionId,
        result.retryWaitMinutes
      );
      if (waited.type === "stop") {
        return finishStopped(flow, missionId, waited.reason);
      }
      continue;
    }

    // Out of credits, or no plan: wait for the reset (a daily look without a plan), then
    // go round again. The cycle number does not move, so the wait uses no cycle.
    // A pause or stop during the wait is handled at the top of the loop.
    if (result.blocked) {
      const waited = await waitForSignal(
        flow,
        missionId,
        result.blockedWaitMinutes ?? 1
      );
      if (waited.type === "stop") {
        return finishStopped(flow, missionId, waited.reason);
      }
      continue;
    }

    const ownerWait = await flow.run("owner-wait", () =>
      ownerWaitStateStep(missionId)
    );
    // Last cycle, or the only remaining work is the owner's decision: stop
    // burning cycles. The run ends here. The decision handler executes and
    // completes even if this run is gone.
    if (ownerWait.waiting) {
      await flow.run("waiting-owner", () => markWaitingOwnerStep(missionId));
      if (cycle >= rules.maxCycles || ownerWait.cycles >= rules.maxCycles) {
        const summary = await flow.run("limit-summary", () =>
          limitSummaryStep(missionId)
        );
        await flow.run("waiting-owner-notify", () =>
          notifyStep(missionId, `Mission finished. ${summary}`)
        );
      }
      return { missionId, status: "waiting_owner" as const };
    }

    // Approvals queued this cycle are settled first, even if the goal is done.
    // Step names stay the same as earlier runs so a mission waiting across a
    // deployment keeps its place and does not send an action twice.
    let declinedOrExpired = false;
    for (const approvalId of result.approvalIds) {
      const decision = await handleApproval(
        flow,
        missionId,
        approvalId,
        continueIfNeeded
      );
      if (decision === "continued") {
        return { missionId, status: "continued" as const };
      }
      if (!shouldExecuteApproval(decision)) {
        declinedOrExpired = true;
      }
    }

    if (result.done && !declinedOrExpired) {
      return finish(flow, missionId, `Goal reached. ${result.summary}`);
    }
    if (result.done && declinedOrExpired) {
      return finish(flow, missionId, "You declined, so nothing was sent.");
    }
    // The last allowed cycle is the end, so there is no wait after it.
    if (cycle >= rules.maxCycles) {
      const summary = await flow.run("limit-summary", () =>
        limitSummaryStep(missionId)
      );
      return finish(flow, missionId, summary);
    }

    await flow.run("waiting", () => markWaitingStep(missionId));

    // A rules change re-waits with the new interval. Any other signal ends the
    // wait, so the next cycle begins.
    let signal: MissionSignal = { type: "rules" };
    while (signal.type === "rules") {
      if (await continueIfNeeded()) {
        return { missionId, status: "continued" as const };
      }
      const latest = await flow.run("rules", () => loadMissionStep(missionId));
      const interval = parseMissionRules(
        latest?.rules ?? reloaded.rules
      ).cycleEveryMinutes;
      signal = await waitForSignal(flow, missionId, interval);
    }
    if (signal.type === "stop") {
      return finishStopped(flow, missionId, signal.reason);
    }
    cycle += 1;
  }
}

async function finish(flow: Flow, missionId: string, summary: string) {
  await flow.run("finish-status", () => setStatusStep(missionId, "completed"));
  await flow.run("finish-event", () =>
    recordEventStep(missionId, "completed", summary)
  );
  await flow.run("finish-notify", () =>
    notifyStep(missionId, `Mission finished. ${summary}`)
  );
  return { missionId, status: "completed" as const };
}

async function finishStopped(flow: Flow, missionId: string, reason?: string) {
  await flow.run("stopped-status", () => setStatusStep(missionId, "stopped"));
  await flow.run("stopped-event", () =>
    recordEventStep(missionId, "stopped", reason ?? "Stopped by the owner.")
  );
  return { missionId, status: "stopped" as const };
}

// Holds the run while it is paused or in quiet hours. Returns when it may run
// again, or when the mission has ended.
async function waitUntilClear(
  flow: Flow,
  missionId: string,
  continueIfNeeded: () => Promise<boolean>
): Promise<"clear" | "continued"> {
  let clearance = await flow.run("clearance", () => clearanceStep(missionId));
  while (!clearance.clear) {
    if (await continueIfNeeded()) {
      return "continued";
    }
    if (clearance.paused) {
      await waitForSignal(flow, missionId, null);
    } else {
      await flow.sleep("quiet", minutesDuration(clearance.quietMinutes));
    }
    clearance = await flow.run("clearance", () => clearanceStep(missionId));
  }
  return "clear";
}

// One wait: for the next cycle (minutes), or for a resume (null, no timer).
// The status is checked first, so a change made just before the wait is not missed.
async function waitForSignal(
  flow: Flow,
  missionId: string,
  cycleEveryMinutes: number | null
): Promise<MissionSignal> {
  const status = await flow.run("status", () => missionStatusStep(missionId));
  if (!status || isTerminal(status)) {
    return { reason: "Ended before the next cycle.", type: "stop" };
  }
  const alreadyChanged =
    cycleEveryMinutes === null ? status !== "paused" : status === "paused";
  if (alreadyChanged) {
    return { type: "wake" };
  }

  const result = await flow.wait(
    "signal",
    missionSignalToken(missionId),
    cycleEveryMinutes === null
      ? PAUSED_POLL
      : minutesDuration(cycleEveryMinutes)
  );
  // A timeout means the cycle is due, or a paused mission should look again.
  if (result.timeout) {
    return { type: "wake" };
  }
  return result.eventData as MissionSignal;
}

// Only an approval runs the action. A decline or an expiry sends nothing. Pure, so it is tested.
export function shouldExecuteApproval(decision: { decision: string }): boolean {
  return decision.decision === "approved";
}

async function handleApproval(
  flow: Flow,
  missionId: string,
  approvalId: string,
  continueIfNeeded: () => Promise<boolean>
): Promise<ApprovalDecision | "continued"> {
  const decision = await waitForApproval(flow, approvalId, continueIfNeeded);
  if (decision === "continued") {
    return "continued";
  }
  await flow.run("approval-recorded", () =>
    recordApprovalDecisionStep(missionId, approvalId, decision)
  );
  if (!shouldExecuteApproval(decision)) {
    return decision;
  }

  // The send is never retried: a retry after a send that could not be recorded would
  // send the action twice. A held action sends nothing, so it may run again.
  let outcome = await flow.run(
    "execute",
    () => executeApprovedActionStep(approvalId),
    { retries: 0 }
  );
  while (outcome.status === "held") {
    if (
      (await waitUntilClear(flow, missionId, continueIfNeeded)) === "continued"
    ) {
      return "continued";
    }
    outcome = await flow.run(
      "execute",
      () => executeApprovedActionStep(approvalId),
      { retries: 0 }
    );
  }
  return decision;
}

// Waits for the owner until the approval expires. The owner is reminded every
// reminder interval. A decision already stored, or made while waiting, is used as is.
async function waitForApproval(
  flow: Flow,
  approvalId: string,
  continueIfNeeded: () => Promise<boolean>
): Promise<ApprovalDecision | "continued"> {
  const decided = (status: {
    decisionNote: string | null;
    status: string;
  }): ApprovalDecision => ({
    decision: status.status === "approved" ? "approved" : "rejected",
    note: status.decisionNote ?? undefined,
  });

  const existing = await flow.run("approval-status", () =>
    readApprovalStep(approvalId)
  );
  if (existing.status !== "pending") {
    return decided(existing);
  }

  for (let round = 0; ; round += 1) {
    if (await continueIfNeeded()) {
      return "continued";
    }
    const plan = await flow.run(`approval-plan-${round}`, () =>
      approvalWaitStep(approvalId)
    );
    if (plan.expired) {
      await flow.run("approval-expire", () => expireApprovalStep(approvalId));
      // The owner may have decided just before the deadline; expiry leaves that decision alone.
      const final = await flow.run("approval-final", () =>
        readApprovalStep(approvalId)
      );
      if (final.status !== "expired") {
        return decided(final);
      }
      return { decision: "rejected", note: "Expired with no decision." };
    }

    const result = await flow.wait(
      "approval",
      missionApprovalToken(approvalId),
      minutesDuration(plan.waitMinutes)
    );
    if (!result.timeout) {
      return result.eventData as ApprovalDecision;
    }

    const after = await flow.run(`approval-check-${round}`, () =>
      readApprovalStep(approvalId)
    );
    if (after.status !== "pending") {
      return decided(after);
    }
    if (round < MAX_APPROVAL_REMINDER_ROUNDS) {
      await flow.run(`approval-remind-${round}`, () =>
        remindApprovalStep(approvalId)
      );
    }
  }
}
