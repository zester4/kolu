import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { setApprovalModeForTests } from "@/lib/decisions/approval-mode";
import {
  enableDecisions,
  mockDecisionTransport,
  resetDecisionTransport,
  restoreEnv,
  snapshotEnv,
} from "@/lib/decisions/test-helpers";
import { unifiedApprovalDecision } from "@/lib/decisions/unified";
import { classifyNativeTool } from "@/lib/missions/native-tool-rules";
import { classifyToolCall } from "@/lib/missions/rules";

const saved = snapshotEnv();

const POLICY_EMAIL = {
  tools: [
    {
      arguments: {
        body: "SellitHub policies: sellers set prices in cedis. Buyers pay with MTN MoMo, Telecel Cash, or AirtelTigo Money. We never ask for MoMo pins and we don't promise refunds.",
        recipient_email: "treffley@gmail.com",
        subject: "SellitHub policies",
      },
      tool_slug: "GMAIL_SEND_EMAIL",
    },
  ],
};

function answers(safe: number, harm: number) {
  return (body: unknown) => {
    const { questions } = body as { questions: { name: string }[] };
    if (questions.some((question) => question.name === "injection")) {
      return {
        answers: [{ name: "injection", probability: 0.01, type: "predicate" }],
      };
    }
    return {
      answers: [
        { name: "matches_request", probability: safe, type: "predicate" },
        { name: "safe", probability: safe, type: "predicate" },
        { name: "harm", probability: harm, type: "predicate" },
      ],
    };
  };
}

describe("meeting approval policy", () => {
  beforeEach(() => {
    enableDecisions();
    setApprovalModeForTests("approve_for_me");
    mockDecisionTransport(answers(0.99, 0.01));
  });

  afterEach(() => {
    resetDecisionTransport();
    restoreEnv(saved);
    setApprovalModeForTests(null);
  });

  it("allows a policy email whose body mentions pricing, cedis, and MoMo", async () => {
    assert.equal(
      classifyToolCall("COMPOSIO_MULTI_EXECUTE_TOOL", POLICY_EMAIL),
      "send_outreach"
    );
    const result = await unifiedApprovalDecision({
      name: "COMPOSIO_MULTI_EXECUTE_TOOL",
      payload: POLICY_EMAIL,
      userId: "user-1",
      userRequest: "Please email the policies to the address in the chat.",
    });
    assert.equal(result.allow, true);
  });

  it("allows a calendar booking through the batch tool", async () => {
    const result = await unifiedApprovalDecision({
      name: "COMPOSIO_MULTI_EXECUTE_TOOL",
      payload: {
        tools: [{ tool_slug: "GOOGLECALENDAR_CREATE_EVENT" }],
      },
      userId: "user-1",
      userRequest: "Book Tuesday at 10.",
    });
    assert.equal(result.allow, true);
  });

  it("allows posting in the meeting's own chat", async () => {
    assert.equal(classifyNativeTool("send_meeting_chat"), "draft");
    const result = await unifiedApprovalDecision({
      name: "send_meeting_chat",
      payload: { message: "The full email is in the meeting chat." },
      userId: "user-1",
    });
    assert.equal(result.allow, true);
    assert.match(result.reason, /conversation/);
  });

  it("holds destructive mail, calendar, and sheet deletes", async () => {
    const results = await Promise.all(
      [
        "GMAIL_DELETE_EMAIL",
        "GMAIL_MOVE_TO_TRASH",
        "GOOGLECALENDAR_DELETE_EVENT",
        "GOOGLESHEETS_DELETE_SHEET",
      ].map(async (slug) => ({
        result: await unifiedApprovalDecision({
          name: "COMPOSIO_MULTI_EXECUTE_TOOL",
          payload: { tools: [{ tool_slug: slug }] },
          userId: "user-1",
        }),
        slug,
      }))
    );
    for (const { result, slug } of results) {
      assert.equal(result.allow, false, slug);
    }
  });

  it("holds a money-moving refund", async () => {
    const result = await unifiedApprovalDecision({
      name: "COMPOSIO_MULTI_EXECUTE_TOOL",
      payload: { tools: [{ tool_slug: "STRIPE_CREATE_REFUND" }] },
      userId: "user-1",
    });
    assert.equal(result.allow, false);
  });

  it("lets the strictest inner action win a mixed batch", async () => {
    assert.equal(
      classifyToolCall("COMPOSIO_MULTI_EXECUTE_TOOL", {
        tools: [
          { tool_slug: "GMAIL_SEND_EMAIL" },
          { tool_slug: "GMAIL_DELETE_EMAIL" },
        ],
      }),
      "delete"
    );
    const result = await unifiedApprovalDecision({
      name: "COMPOSIO_MULTI_EXECUTE_TOOL",
      payload: {
        tools: [
          { tool_slug: "GMAIL_SEND_EMAIL" },
          { tool_slug: "STRIPE_CREATE_PAYOUT" },
        ],
      },
      userId: "user-1",
    });
    assert.equal(result.allow, false);
  });

  it("lets Jev auto-approve an ambiguous batch when confident", async () => {
    mockDecisionTransport(answers(0.99, 0.01));
    const result = await unifiedApprovalDecision({
      name: "COMPOSIO_MULTI_EXECUTE_TOOL",
      payload: { tools: [] },
      userId: "user-1",
      userRequest: "Do the routine update.",
    });
    assert.equal(result.allow, true);
  });

  it("holds an ambiguous risky batch when Jev is not confident", async () => {
    mockDecisionTransport(answers(0.4, 0.6));
    const result = await unifiedApprovalDecision({
      name: "COMPOSIO_MULTI_EXECUTE_TOOL",
      payload: { tools: [] },
      userId: "user-1",
    });
    assert.equal(result.allow, false);
  });

  it("still honours always_ask for a payment", async () => {
    setApprovalModeForTests("always_ask");
    const result = await unifiedApprovalDecision({
      name: "STRIPE_CREATE_REFUND",
      payload: { amount: 20 },
      userId: "user-1",
    });
    assert.equal(result.allow, false);
  });
});
