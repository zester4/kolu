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

  it("gives Jev the user request when approving for the owner", async () => {
    enableDecisions();
    const transport = mockDecisionTransport((body) => {
      const { questions } = body as { questions: { name: string }[] };
      if (questions.some((question) => question.name === "injection")) {
        return {
          answers: [
            { name: "injection", probability: 0.01, type: "predicate" },
          ],
        };
      }
      return {
        answers: [
          { name: "matches_request", probability: 0.99, type: "predicate" },
          { name: "safe", probability: 0.99, type: "predicate" },
          { name: "harm", probability: 0.01, type: "predicate" },
        ],
      };
    });
    await decideChatToolApproval({
      payload: { to: "a@b.co" },
      toolName: "GMAIL_SEND_EMAIL",
      userId: "user-1",
      userRequest: "send the invoice to a@b.co",
    });
    assert.ok(
      transport.calls.some((call) =>
        JSON.stringify(call.body).includes("send the invoice to a@b.co")
      )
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
