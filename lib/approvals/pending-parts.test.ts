import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isPendingApprovalPart,
  pendingApprovalReply,
} from "@/lib/approvals/pending-parts";

describe("pending approval parts", () => {
  it("matches a stored approval and an AI SDK approval request", () => {
    assert.equal(
      isPendingApprovalPart({
        output: { approvalId: "a1", status: "pending" },
        type: "tool-knowledgeProposeEntry",
      }),
      true
    );
    assert.equal(
      isPendingApprovalPart({
        state: "approval-requested",
        type: "tool-callPlace",
      }),
      true
    );
  });

  it("does not treat approvalStatus as a pending card", () => {
    assert.equal(
      isPendingApprovalPart({
        output: { status: "pending" },
        type: "tool-approvalStatus",
      }),
      false
    );
  });

  it("tells the owner where the card was posted", () => {
    assert.match(pendingApprovalReply("Telegram"), /Telegram/);
    assert.doesNotMatch(pendingApprovalReply("Telegram"), /web chat/);
  });
});
