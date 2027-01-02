import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { MAX_APPROVAL_REMINDER_ROUNDS } from "@/lib/missions/workflow";

describe("mission inner-loop step budget", () => {
  it("continues from approval, pause, and rules waits", () => {
    const workflow = readFileSync(
      join(process.cwd(), "lib/missions/workflow.ts"),
      "utf8"
    );
    assert.match(workflow, /continueIfNeeded/);
    assert.match(
      workflow,
      /waitUntilClear\(flow, missionId, continueIfNeeded\)/
    );
    assert.match(
      workflow,
      /waitForApproval\(flow, approvalId, continueIfNeeded\)/
    );
    assert.match(workflow, /MAX_APPROVAL_REMINDER_ROUNDS/);
    assert.equal(MAX_APPROVAL_REMINDER_ROUNDS, 8);
  });
});
