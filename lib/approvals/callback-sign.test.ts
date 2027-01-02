import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  packApprovalId,
  parseSignedApprovalAction,
  signApprovalAction,
  unpackApprovalId,
} from "@/lib/approvals/callback-sign";

const ID = "9f1c2e4a-7b3d-4e5f-8a6b-0c1d2e3f4a5b";
const SECRET = "test-approval-secret";

describe("signed approval buttons", () => {
  it("packs a UUID and stays inside Telegram's 64-byte limit", () => {
    const packed = packApprovalId(ID);
    assert.ok(packed);
    assert.equal(unpackApprovalId(packed), ID);
    const signed = signApprovalAction("approved", ID, SECRET);
    assert.ok(signed.length <= 64);
    assert.deepEqual(parseSignedApprovalAction(signed, SECRET), {
      approvalId: ID,
      decision: "approved",
      signed: true,
    });
  });

  it("rejects a tampered signature", () => {
    const signed = signApprovalAction("rejected", ID, SECRET);
    const tampered = `${signed.slice(0, -1)}x`;
    assert.equal(parseSignedApprovalAction(tampered, SECRET), null);
  });

  it("accepts a legacy unsigned button during the transition", () => {
    assert.deepEqual(
      parseSignedApprovalAction(`approval:approve:${ID}`, SECRET),
      {
        approvalId: ID,
        decision: "approved",
        signed: false,
      }
    );
  });
});
