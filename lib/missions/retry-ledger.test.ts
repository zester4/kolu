import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { isUnknownExternalOutcome } from "@/lib/http/external-timeout";
import { actionKey } from "@/lib/missions/action-key";

describe("mission retry ledger", () => {
  it("uses a retry-stable key from mission, cycle, tool, and args", () => {
    const first = actionKey({
      cycle: 2,
      input: { body: "hi", to: "a@example.com" },
      missionId: "m1",
      toolName: "GMAIL_SEND_EMAIL",
    });
    const second = actionKey({
      cycle: 2,
      input: { body: "hi", to: "a@example.com" },
      missionId: "m1",
      toolName: "GMAIL_SEND_EMAIL",
    });
    assert.equal(first, second);
  });

  it("treats a timeout after send as an unknown outcome", () => {
    const error = new Error("Composio execution timed out");
    error.name = "TimeoutError";
    assert.equal(isUnknownExternalOutcome(error), true);
    const planner = readFileSync(
      join(process.cwd(), "lib/missions/planner.ts"),
      "utf8"
    );
    assert.match(planner, /isUnknownExternalOutcome/);
    assert.match(planner, /was not run again/);
  });

  it("does not retry the cycle step", () => {
    const workflow = readFileSync(
      join(process.cwd(), "lib/missions/workflow.ts"),
      "utf8"
    );
    assert.match(workflow, /retries: 0/);
    assert.doesNotMatch(workflow, /retries: 1/);
  });
});
