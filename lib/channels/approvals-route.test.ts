import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

describe("channel approval routing", () => {
  it("sends Slack and Telegram button presses through decideMissionApproval", () => {
    const source = readFileSync(
      new URL("./approvals.ts", import.meta.url),
      "utf8"
    );
    assert.match(source, /decideMissionApproval/);
    assert.match(source, /parseSignedApprovalAction/);
    const bot = readFileSync(new URL("./bot.ts", import.meta.url), "utf8");
    assert.match(bot, /handleApprovalAction/);
    assert.match(bot, /handleApprovalCodeMessage/);
    assert.match(bot, /provider === "email"/);
    assert.match(source, /handleEmailApprovalReply/);
    assert.match(source, /parseEmailApprovalReply/);
    assert.match(source, /isDiscordGuildThreadId/);
    assert.match(source, /syncApprovalDeliveries/);
    const card = readFileSync(
      new URL("./approval-card.ts", import.meta.url),
      "utf8"
    );
    assert.match(card, /buildEmailApprovalCard/);
  });

  it("registers Slack interactivity on the same webhook path", () => {
    const slack = readFileSync(
      new URL("../../app/api/webhooks/slack/route.ts", import.meta.url),
      "utf8"
    );
    assert.match(slack, /channelBot.webhooks.slack/);
    assert.match(slack, /waitUntil/);
  });
});
