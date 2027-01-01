import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  missionApprovedNotice,
  missionDeclinedNotice,
  missionExpiredNotice,
  missionLimitSummary,
  missionWaitingNotice,
  onlyOwnerDecisionRemains,
  recordedWaitingOnOwner,
  watchdogDecision,
} from "@/lib/missions/final-notice";

describe("missionLimitSummary", () => {
  it("says the only open item is the owner's approval, not a missed goal", () => {
    assert.equal(
      missionLimitSummary({ cycles: 5, maxCycles: 5, pendingApprovals: 1 }),
      "All 5 cycles done; 1 approval is waiting for you in Missions."
    );
  });

  it("counts several pending approvals", () => {
    assert.equal(
      missionLimitSummary({ cycles: 5, maxCycles: 5, pendingApprovals: 2 }),
      "All 5 cycles done; 2 approvals are waiting for you in Missions."
    );
  });

  it("uses the cycle limit only when nothing is pending", () => {
    assert.equal(
      missionLimitSummary({ cycles: 5, maxCycles: 5, pendingApprovals: 0 }),
      "Reached the cycle limit of 5. Open plan steps are listed in the plan."
    );
  });

  it("never mentions a cycle beyond the limit", () => {
    const text = missionLimitSummary({
      cycles: 5,
      maxCycles: 5,
      pendingApprovals: 1,
    });
    assert.doesNotMatch(text, /cycle 6|6 cycles/);
  });
});

describe("outcome notices", () => {
  it("names the recipient after an approval", () => {
    assert.equal(
      missionApprovedNotice("alex@selithub.example"),
      "Mission finished. Approved and sent to alex@selithub.example."
    );
  });

  it("says nothing was sent after a decline or expiry", () => {
    assert.equal(
      missionDeclinedNotice(),
      "Mission finished. You declined, so nothing was sent."
    );
    assert.equal(
      missionExpiredNotice(),
      "Mission finished. The approval expired, so nothing was sent."
    );
  });

  it("sends the waiting line once the cycles are done", () => {
    assert.equal(
      missionWaitingNotice({ cycles: 5, pendingApprovals: 1 }),
      "Mission finished. All 5 cycles done; 1 approval is waiting for you in Missions."
    );
  });
});

describe("watchdogDecision", () => {
  it("does not restart a mission waiting on the owner, even if its run looks orphaned", () => {
    assert.equal(
      watchdogDecision({
        cycles: 5,
        maxCycles: 5,
        orphaned: true,
        pendingApprovals: 1,
      }),
      "wait"
    );
  });

  it("does not restart a waiting_owner mission", () => {
    assert.equal(
      watchdogDecision({
        cycles: 5,
        maxCycles: 5,
        orphaned: true,
        pendingApprovals: 0,
        status: "waiting_owner",
      }),
      "wait"
    );
  });

  it("never restarts past the cycle limit", () => {
    assert.equal(
      watchdogDecision({
        cycles: 5,
        maxCycles: 5,
        orphaned: true,
        pendingApprovals: 0,
      }),
      "finish"
    );
  });

  it("still restarts a run that never began, below the limit", () => {
    assert.equal(
      watchdogDecision({
        cycles: 3,
        maxCycles: 5,
        orphaned: true,
        pendingApprovals: 0,
      }),
      "restart"
    );
  });

  it("leaves a live run below the limit alone", () => {
    assert.equal(
      watchdogDecision({
        cycles: 3,
        maxCycles: 5,
        orphaned: false,
        pendingApprovals: 0,
      }),
      "leave"
    );
  });

  it("reproduces the 5-cycle run: cycle 5 raised an approval, so the mission waits", () => {
    const decision = watchdogDecision({
      cycles: 5,
      maxCycles: 5,
      orphaned: true,
      pendingApprovals: 1,
    });
    assert.equal(decision, "wait");
  });
});

describe("onlyOwnerDecisionRemains", () => {
  it("is true when every other step is done and an approval is pending", () => {
    assert.equal(
      onlyOwnerDecisionRemains({
        openPlanSteps: 0,
        pendingApprovals: 1,
        recordedWaitingOnOwner: false,
      }),
      true
    );
  });

  it("is true when the agent recorded that it is waiting on the owner", () => {
    assert.equal(
      onlyOwnerDecisionRemains({
        openPlanSteps: 1,
        pendingApprovals: 1,
        recordedWaitingOnOwner: true,
      }),
      true
    );
  });

  it("is false when other plan steps are still open", () => {
    assert.equal(
      onlyOwnerDecisionRemains({
        openPlanSteps: 2,
        pendingApprovals: 1,
        recordedWaitingOnOwner: false,
      }),
      false
    );
  });
});

describe("recordedWaitingOnOwner", () => {
  it("reads the incident wait line", () => {
    assert.equal(
      recordedWaitingOnOwner({
        approvalIds: ["appr-1"],
        events: [
          {
            summary: "Waiting for appr-1: waiting on the owner's decision",
          },
        ],
      }),
      true
    );
  });
});
