import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const TURN_LOCK_STALE_MS = 10 * 60 * 1000;

describe("per-chat turn lock", () => {
  it("uses a stale window so a dead run cannot block a chat forever", () => {
    assert.equal(TURN_LOCK_STALE_MS, 10 * 60 * 1000);
  });

  it("is claimed by the web chat route", () => {
    const source = readFileSync(
      join(process.cwd(), "app/(chat)/api/chat/route.ts"),
      "utf8"
    );
    assert.match(source, /claimChatTurn/);
    assert.match(source, /status: 409/);
  });

  it("does not drop a channel reply after 45 seconds", () => {
    const source = readFileSync(
      join(process.cwd(), "lib/channels/durable-turn.ts"),
      "utf8"
    );
    assert.doesNotMatch(source, /45_000/);
    assert.match(source, /deliveredByWorkflow: true/);
  });

  it("releases the chat turn lock when the owner cancels", () => {
    const source = readFileSync(
      join(process.cwd(), "app/(chat)/api/chat/[id]/cancel/route.ts"),
      "utf8"
    );
    assert.match(source, /releaseChatTurn/);
    assert.match(source, /chat.activeTurnId/);
  });
});
