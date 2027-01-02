import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { channelTurnFromSavedParts } from "./saved-reply";

describe("channel saved reply", () => {
  it("reads the final text the workflow saved", () => {
    const turn = channelTurnFromSavedParts(
      [{ text: "Sent the invoice.", type: "text" }],
      "user-1"
    );
    assert.equal(turn.reply, "Sent the invoice.");
  });

  it("asks the owner to approve on the web when a tool is waiting", () => {
    const turn = channelTurnFromSavedParts(
      [{ type: "tool-approval-request" }],
      "user-1"
    );
    assert.match(turn.reply, /Allow card/);
  });
});
