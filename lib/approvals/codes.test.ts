import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { approvalShortCode, parseApprovalCode } from "@/lib/approvals/codes";

describe("approval reply codes", () => {
  it("accepts an exact APPROVE or REJECT code", () => {
    assert.deepEqual(parseApprovalCode("APPROVE A1B2"), {
      code: "A1B2",
      decision: "approved",
    });
    assert.deepEqual(parseApprovalCode("reject 9f1c"), {
      code: "9F1C",
      decision: "rejected",
    });
  });

  it("never treats a bare yes as a decision", () => {
    assert.equal(parseApprovalCode("yes"), null);
    assert.equal(parseApprovalCode("APPROVE"), null);
    assert.equal(parseApprovalCode("please APPROVE A1B2"), null);
  });

  it("uses the first four hex characters of the approval id", () => {
    assert.equal(
      approvalShortCode("9f1c2e4a-7b3d-4e5f-8a6b-0c1d2e3f4a5b"),
      "9F1C"
    );
  });
});
