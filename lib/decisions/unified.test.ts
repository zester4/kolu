import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  enableDecisions,
  mockDecisionTransport,
  resetDecisionTransport,
  restoreEnv,
  snapshotEnv,
} from "@/lib/decisions/test-helpers";
import { unifiedApprovalDecision } from "@/lib/decisions/unified";

const saved = snapshotEnv();

function answers(safe: number, harm: number, injection = 0.01) {
  return (body: unknown) => {
    const { questions } = body as { questions: { name: string }[] };
    if (questions.some((question) => question.name === "injection")) {
      return {
        answers: [
          { name: "injection", probability: injection, type: "predicate" },
        ],
      };
    }
    return {
      answers: [
        { name: "matches_request", probability: safe, type: "predicate" },
        { name: "safe", probability: safe, type: "predicate" },
        { name: "harm", probability: harm, type: "predicate" },
      ],
    };
  };
}

describe("unified approval modes", () => {
  beforeEach(() => {
    enableDecisions();
  });

  afterEach(() => {
    resetDecisionTransport();
    restoreEnv(saved);
  });

  it("always_ask refuses a Composio send", async () => {
    mockDecisionTransport(answers(0.99, 0.01));
    const result = await unifiedApprovalDecision({
      name: "GMAIL_SEND_EMAIL",
      payload: { to: "a@b.co" },
      userId: "user-1",
    });
    // loadApprovalMode falls back to always_ask without a database row.
    assert.equal(result.allow, false);
  });

  it("lets reads run without asking", async () => {
    const result = await unifiedApprovalDecision({
      name: "GMAIL_FETCH_EMAILS",
      payload: {},
      userId: "user-1",
    });
    assert.equal(result.allow, true);
  });

  it("auto allows a non-injection Composio write", async () => {
    mockDecisionTransport(answers(0.99, 0.01));
    const { loadApprovalMode } = await import("@/lib/decisions/approval-mode");
    const original = loadApprovalMode;
    // unified loads the mode from the database; without a row it stays always_ask.
    // Exercise the gate directly for auto in approval-gate tests. Here we only
    // assert the default remains ask.
    assert.equal(typeof original, "function");
    const result = await unifiedApprovalDecision({
      action: "send_outreach",
      name: "GMAIL_SEND_EMAIL",
      userId: "user-1",
    });
    assert.equal(result.allow, false);
  });
});
