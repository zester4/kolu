import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { liveFailureMessage } from "@/lib/meetings/realtime-failure";

describe("liveFailureMessage", () => {
  it("says the live transcript stopped, and that the full transcript follows", () => {
    const text = liveFailureMessage(undefined);
    assert.match(text, /Live transcript stopped/);
    assert.match(text, /full transcript will be filled in/);
  });

  it("includes Recall's failure code when there is one, trimmed", () => {
    assert.match(
      liveFailureMessage("  endpoint_timeout  "),
      /\(endpoint_timeout\)/
    );
  });

  it("ignores a code that is not text, and caps a long one", () => {
    assert.doesNotMatch(liveFailureMessage(42), /\(/);
    const long = liveFailureMessage("x".repeat(500));
    assert.ok(long.length < 400);
  });
});
