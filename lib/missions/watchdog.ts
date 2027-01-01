import "server-only";

import { randomUUID } from "node:crypto";
import {
  missionLimitSummary,
  watchdogDecision,
} from "@/lib/missions/final-notice";
import { isOrphanedRun } from "@/lib/missions/orphan-rules";
import { approvalDeadline, parseMissionRules } from "@/lib/missions/rules";
import { startMissionRun } from "@/lib/missions/signals";
import {
  isStalled,
  progressBaseline,
  shouldNotifyStall,
} from "@/lib/missions/stall-rules";
import { notifyStep } from "@/lib/missions/steps";
import {
  claimRunRestart,
  countPendingMissionApprovals,
  expireApproval,
  listMissionApprovals,
  listMissionsForWatchdog,
  markStallNotified,
  recordMissionEvent,
  runStartState,
  setMissionStatus,
} from "@/lib/missions/store";
import { alertOwnerFailure } from "@/lib/recovery/alerts";

type WatchdogRow = Awaited<ReturnType<typeof listMissionsForWatchdog>>[number];

async function settleWaitingOwner(row: WatchdogRow, now: Date) {
  if (row.status !== "waiting_owner") {
    return false;
  }
  const approvals = await listMissionApprovals(row.id);
  let expiredAny = false;
  const overdue = approvals.filter(
    (approval) =>
      approval.status === "pending" &&
      approvalDeadline(approval).getTime() <= now.getTime()
  );
  if (overdue.length > 0) {
    await Promise.all(overdue.map((approval) => expireApproval(approval.id)));
    expiredAny = true;
  }
  const pending = await countPendingMissionApprovals(row.id);
  if (pending > 0) {
    return false;
  }
  const decided = (await listMissionApprovals(row.id)).find(
    (approval) =>
      approval.status === "approved" ||
      approval.status === "rejected" ||
      approval.status === "expired" ||
      approval.status === "sent" ||
      approval.status === "sending"
  );
  if (!decided) {
    return expiredAny;
  }
  const { resumeMissionAfterApproval } = await import(
    "@/lib/missions/approval-resume"
  );
  await resumeMissionAfterApproval({
    approvalId: decided.id,
    decision:
      decided.status === "rejected"
        ? "rejected"
        : decided.status === "expired"
          ? "expired"
          : "approved",
  });
  return true;
}

// Starts again a run whose start was saved but never began. Only a run that never
// began is restarted, so a live run is never doubled. Returns true when it did.
export async function restartIfOrphaned(row: WatchdogRow, now: Date) {
  if (!row.runId) {
    return false;
  }
  if (row.status === "waiting_owner") {
    return settleWaitingOwner(row, now);
  }
  if (row.status !== "active") {
    return false;
  }
  const starts = await runStartState(row.id, row.runId);
  const orphaned = isOrphanedRun({
    claimedAt: row.updatedAt,
    cycles: row.cycles,
    now,
    startAt: row.startAt,
    status: row.status,
    ...starts,
  });
  const pendingApprovals = await countPendingMissionApprovals(row.id);
  const decision = watchdogDecision({
    cycles: row.cycles,
    maxCycles: parseMissionRules(row.rules).maxCycles,
    orphaned,
    pendingApprovals,
    status: row.status,
  });
  // A mission waiting on the owner is never restarted or finished here.
  if (decision === "wait" || decision === "leave") {
    return false;
  }
  // At the cycle limit, a run that never began is finished here. A live run
  // finishes itself, so the watchdog does not cut it short. Never start cycle N+1.
  if (decision === "finish") {
    if (!orphaned) {
      return false;
    }
    const summary = missionLimitSummary({
      cycles: row.cycles,
      maxCycles: parseMissionRules(row.rules).maxCycles,
      pendingApprovals: 0,
    });
    await setMissionStatus(row.id, "completed");
    await recordMissionEvent({
      kind: "completed",
      missionId: row.id,
      summary,
    });
    await notifyStep(row.id, `Mission finished. ${summary}`);
    return true;
  }
  const nextRunId = `mission-${row.id}-r${randomUUID()}`;
  const claimed = await claimRunRestart(row.id, row.runId, nextRunId, now);
  if (!claimed) {
    return false;
  }
  await recordMissionEvent({
    kind: "restarted",
    missionId: row.id,
    summary: `The run never began, so it was started again from cycle ${row.cycles + 1}.`,
  });
  try {
    await startMissionRun(row.id, {
      runId: nextRunId,
      startAt: row.startAt,
      startCycle: row.cycles + 1,
    });
  } catch (error) {
    // The new run id is saved without a workflow, so the next tick finds it again
    // once the grace period passes and tries once more.
    console.error("[mission-watchdog] restart could not be triggered", {
      error,
      missionId: row.id,
    });
  }
  return true;
}

// Finds missions that have stopped moving and tells their owner, at most once a day.
// A run that never began is started again. Any other stuck run is a decision for the owner.
export async function runMissionWatchdog(now = new Date()) {
  const rows = await listMissionsForWatchdog();
  let restarted = 0;
  let stalled = 0;
  let notified = 0;
  for (const row of rows) {
    // biome-ignore lint/performance/noAwaitInLoops: each mission is checked in turn
    if (await restartIfOrphaned(row, now)) {
      restarted += 1;
      continue;
    }
    const rules = parseMissionRules(row.rules);
    const lastProgressAt = progressBaseline({
      createdAt: row.createdAt,
      lastEventAt: row.lastEventAt,
      startAt: row.startAt,
    });
    if (
      !isStalled({
        cycleEveryMinutes: rules.cycleEveryMinutes,
        lastProgressAt,
        now,
        startAt: row.startAt,
        status: row.status,
        waitKey: row.waitKey,
      })
    ) {
      continue;
    }
    stalled += 1;
    if (!shouldNotifyStall({ notifiedAt: row.stallNotifiedAt, now })) {
      continue;
    }
    await recordMissionEvent({
      kind: "note",
      missionId: row.id,
      summary: `No progress since ${lastProgressAt.toISOString()}. The owner has been told.`,
    });
    const result = await alertOwnerFailure({
      critical: true,
      source: "mission",
      text: `The mission "${row.title}" has not made progress since ${lastProgressAt.toISOString().slice(0, 16).replace("T", " ")} UTC. It may need attention: you can ask me to check it, pause it or restart it.`,
      userId: row.userId,
    });
    if (!result.limited) {
      await markStallNotified(row.id, now);
      notified += 1;
    }
  }
  return { checked: rows.length, notified, restarted, stalled };
}
