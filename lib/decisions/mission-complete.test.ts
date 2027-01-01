import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { checkMissionComplete, pendingApprovalNote } from "./mission-complete";
import {
  enableDecisions,
  mockDecisionTransport,
  resetDecisionTransport,
  restoreEnv,
  snapshotEnv,
} from "./test-helpers";

const saved = snapshotEnv();

describe("mission completion check", () => {
  beforeEach(() => {
    enableDecisions();
  });

  afterEach(() => {
    resetDecisionTransport();
    restoreEnv(saved);
  });

  it("keeps the mission working when Jev is not confident", async () => {
    mockDecisionTransport(() => ({
      answers: [{ name: "complete", probability: 0.4, type: "predicate" }],
    }));
    const verdict = await checkMissionComplete({
      goal: "Send the recap",
      history: "Drafted the recap.",
      plan: "1. [done] Draft",
      rejectCount: 0,
      summary: "Drafted only.",
    });
    assert.equal(verdict.allow, false);
    assert.match(verdict.reason, /not confident/);
  });

  it("allows finish after repeated unconfident checks", async () => {
    const { calls } = mockDecisionTransport(() => ({
      answers: [{ name: "complete", probability: 0.1, type: "predicate" }],
    }));
    const verdict = await checkMissionComplete({
      goal: "Send the recap",
      history: "",
      plan: "",
      rejectCount: 3,
      summary: "Tried.",
    });
    assert.equal(verdict.allow, true);
    assert.equal(calls.length, 0);
  });

  it("tells Jev that an approval waiting for the owner is delivered-pending", async () => {
    const { calls } = mockDecisionTransport(() => ({
      answers: [{ name: "complete", probability: 0.95, type: "predicate" }],
    }));
    const verdict = await checkMissionComplete({
      goal: "Send the recap",
      history: "",
      pendingApprovals: 1,
      plan: "1. [done] Draft",
      rejectCount: 0,
      summary: "Drafted; the send waits for the owner.",
    });
    assert.equal(verdict.allow, true);
    assert.equal(calls.length, 1);
    assert.match(JSON.stringify(calls[0]), /delivered-pending/);
  });

  it("short-circuits a low Jev score when only the owner's decision remains", async () => {
    const { calls } = mockDecisionTransport(() => ({
      answers: [{ name: "complete", probability: 0.47, type: "predicate" }],
    }));
    const verdict = await checkMissionComplete({
      goal: "Win back the customer",
      history: "Waiting for approval: waiting on the owner's decision",
      onlyOwnerDecision: true,
      pendingApprovals: 1,
      plan: "1. [pending] Send the win-back email",
      rejectCount: 0,
      summary: "Draft ready; waiting on the owner.",
    });
    assert.equal(verdict.allow, true);
    assert.equal(calls.length, 0);
  });

  it("still asks Jev when other work remains, even if an approval is pending", async () => {
    mockDecisionTransport(() => ({
      answers: [{ name: "complete", probability: 0.47, type: "predicate" }],
    }));
    const verdict = await checkMissionComplete({
      goal: "Win back the customer",
      history: "",
      pendingApprovals: 1,
      plan: "1. [pending] Research\n2. [pending] Send",
      rejectCount: 0,
      summary: "Still working.",
    });
    assert.equal(verdict.allow, false);
  });

  it("says nothing extra when no approval is waiting", () => {
    assert.equal(pendingApprovalNote(0), "");
    assert.match(pendingApprovalNote(2), /2 approvals are waiting/);
    assert.match(pendingApprovalNote(1), /1 approval is waiting/);
  });
});
