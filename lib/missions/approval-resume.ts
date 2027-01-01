import "server-only";

import {
  approvalRecipient,
  missionApprovedNotice,
  missionDeclinedNotice,
  missionExpiredNotice,
} from "@/lib/missions/final-notice";
import { isTerminal, parseMissionRules } from "@/lib/missions/rules";
import { startMissionRun } from "@/lib/missions/signals";
import {
  executeApprovedActionStep,
  notifyStep,
  recordEventStep,
} from "@/lib/missions/steps";
import {
  countPendingMissionApprovals,
  getApproval,
  getMission,
  listMissionApprovals,
  setMissionStatus,
  setRunId,
} from "@/lib/missions/store";

export type ApprovalResumeOutcome =
  | "approved"
  | "declined"
  | "expired"
  | "noop"
  | "continued";

async function executeApprovedOnce(approvalId: string) {
  const outcome = await executeApprovedActionStep(approvalId);
  // A held send is retried by the live run after quiet hours. Do not spin here.
  if (outcome.status === "held") {
    return outcome;
  }
  return outcome;
}

// After the owner decides, finish or continue a mission that was waiting on them.
// Duplicate deliveries are no-ops: the action is claimed once, and a finished
// mission ignores a later call.
export async function resumeMissionAfterApproval(input: {
  approvalId: string;
  decision: "approved" | "rejected" | "expired";
}): Promise<ApprovalResumeOutcome> {
  const approval = await getApproval(input.approvalId);
  if (!approval?.missionId) {
    return "noop";
  }
  const mission = await getMission(approval.missionId);
  if (!mission || isTerminal(mission.status)) {
    return "noop";
  }

  if (input.decision === "approved" || approval.status === "approved") {
    await executeApprovedOnce(approval.id);
  }

  const pending = await countPendingMissionApprovals(mission.id);
  if (pending > 0) {
    return "noop";
  }

  // A live run still in handleApproval records the decision itself. Execution
  // above is idempotent, so doing it here as well cannot send twice.
  if (mission.status !== "waiting_owner") {
    return "noop";
  }

  const rules = parseMissionRules(mission.rules);
  const approvals = await listMissionApprovals(mission.id);
  const expired =
    input.decision === "expired" ||
    approvals.some((row) => row.status === "expired");
  const declined =
    input.decision === "rejected" ||
    approvals.some((row) => row.status === "rejected");

  if (!declined && !expired) {
    if (mission.cycles < rules.maxCycles) {
      await setMissionStatus(mission.id, "active");
      const nextCycle = mission.cycles + 1;
      const runId = `mission-${mission.id}-a${approval.id.replaceAll("-", "").slice(0, 12)}`;
      await setRunId(mission.id, runId);
      try {
        await startMissionRun(mission.id, {
          runId,
          startCycle: nextCycle,
        });
      } catch (error) {
        console.error(
          "[mission] approval resume could not start the next run",
          {
            error,
            missionId: mission.id,
          }
        );
      }
      return "continued";
    }
    const latest = await getApproval(approval.id);
    const notice = missionApprovedNotice(
      approvalRecipient(latest?.payload ?? approval.payload)
    );
    await setMissionStatus(mission.id, "completed");
    await recordEventStep(
      mission.id,
      "completed",
      notice.replace(/^Mission finished\.\s*/, "")
    );
    await notifyStep(mission.id, notice);
    return "approved";
  }

  const notice = expired ? missionExpiredNotice() : missionDeclinedNotice();
  await setMissionStatus(mission.id, "completed");
  await recordEventStep(
    mission.id,
    "completed",
    notice.replace(/^Mission finished\.\s*/, "")
  );
  await notifyStep(mission.id, notice);
  return expired ? "expired" : "declined";
}
