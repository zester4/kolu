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

  it("says the approval card was posted when a tool is waiting", () => {
    const turn = channelTurnFromSavedParts(
      [{ type: "tool-approval-request" }],
      "user-1"
    );
    assert.match(turn.reply, /card was posted/);
  });

  it("does not treat an approval status check as a waiting card", () => {
    const turn = channelTurnFromSavedParts(
      [
        { text: "Still waiting.", type: "text" },
        { type: "tool-approvalStatus" },
      ],
      "user-1"
    );
    assert.equal(turn.reply, "Still waiting.");
  });
});
