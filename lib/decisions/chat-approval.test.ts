import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { decideChatToolApproval } from "@/lib/decisions/chat-approval";
import {
  enableDecisions,
  mockDecisionTransport,
  resetDecisionTransport,
  restoreEnv,
  snapshotEnv,
} from "@/lib/decisions/test-helpers";
import {
  rememberSkillLocal,
  resetLoadedSkillsForTests,
} from "@/lib/skills/loaded-store";

const saved = snapshotEnv();

describe("chat approval modes", () => {
  beforeEach(() => {
    resetLoadedSkillsForTests();
    rememberSkillLocal("user-1", "user-1", "gmail");
    rememberSkillLocal("user-1", "user-1", "chuskybrowser");
  });

  afterEach(() => {
    resetDecisionTransport();
    restoreEnv(saved);
    resetLoadedSkillsForTests();
  });

  it("keeps the previous chat waits when decisions are off", async () => {
    process.env.DECISIONS_ENABLED = "0";
    assert.equal(
      await decideChatToolApproval({
        payload: { confirm: true },
        toolName: "chusky_buy",
        userId: "user-1",
      }),
      "user-approval"
    );
    assert.equal(
      await decideChatToolApproval({
        payload: { to: "a@b.co" },
        toolName: "GMAIL_SEND_EMAIL",
        userId: "user-1",
      }),
      "approved"
    );
  });

  it("asks before a Composio send in the default always_ask mode", async () => {
    enableDecisions();
    mockDecisionTransport(() => ({
      answers: [{ name: "injection", probability: 0.01, type: "predicate" }],
    }));
    assert.equal(
      await decideChatToolApproval({
        payload: { to: "a@b.co" },
        toolName: "GMAIL_SEND_EMAIL",
        userId: "user-1",
      }),
      "user-approval"
    );
  });

  it("lets a Composio read run", async () => {
    enableDecisions();
    assert.equal(
      await decideChatToolApproval({
        payload: {},
        toolName: "GMAIL_FETCH_EMAILS",
        userId: "user-1",
      }),
      "approved"
    );
  });
});
