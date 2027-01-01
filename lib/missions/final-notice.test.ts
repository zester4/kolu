import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  missionLimitSummary,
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
