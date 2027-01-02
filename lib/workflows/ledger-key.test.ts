import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { recipeToolLedgerId } from "./ledger-key";

describe("recipe tool ledger key", () => {
  it("is stable across argument key order", () => {
    const first = recipeToolLedgerId({
      args: { body: "hi", to: "a@example.com" },
      runId: "run-1",
      toolName: "GMAIL_SEND_EMAIL",
    });
    const second = recipeToolLedgerId({
      args: { body: "hi", to: "a@example.com" },
      runId: "run-1",
      toolName: "GMAIL_SEND_EMAIL",
    });
    assert.equal(first, second);
  });
});
