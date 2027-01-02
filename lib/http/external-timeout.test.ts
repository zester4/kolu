import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_EXTERNAL_FETCH_TIMEOUT_MS,
  externalFetchTimeoutMs,
  isUnknownExternalOutcome,
} from "./external-timeout";

describe("external fetch timeout", () => {
  it("defaults to 15 seconds and reads a positive override", () => {
    assert.equal(externalFetchTimeoutMs({}), DEFAULT_EXTERNAL_FETCH_TIMEOUT_MS);
    assert.equal(
      externalFetchTimeoutMs({ EXTERNAL_FETCH_TIMEOUT_MS: "8000" }),
      8000
    );
    assert.equal(
      externalFetchTimeoutMs({ EXTERNAL_FETCH_TIMEOUT_MS: "nope" }),
      DEFAULT_EXTERNAL_FETCH_TIMEOUT_MS
    );
  });

  it("treats timeouts as unknown outcomes", () => {
    const timeout = new Error("The operation was aborted due to timeout");
    timeout.name = "TimeoutError";
    assert.equal(isUnknownExternalOutcome(timeout), true);
    assert.equal(isUnknownExternalOutcome(new Error("invalid_grant")), false);
  });
});
