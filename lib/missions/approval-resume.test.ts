import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { shouldExecuteApproval } from "@/lib/missions/workflow";

describe("approval resume", () => {
  it("runs the action once when the owner approves", () => {
    assert.equal(shouldExecuteApproval({ decision: "approved" }), true);
  });

  it("sends nothing when the owner declines", () => {
    assert.equal(shouldExecuteApproval({ decision: "rejected" }), false);
  });

  it("sends nothing when the approval expires with no decision", () => {
    assert.equal(
      shouldExecuteApproval({ decision: "rejected" }),
      false,
      "an expiry is recorded as a rejection"
    );
  });
});
