import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { decideMissionApproval } from "@/lib/missions/service";
import {
  setStandaloneOwnerNoticeForTests,
  setStandaloneToolRunnerForTests,
} from "@/lib/missions/standalone-execute";
import {
  createApproval,
  decideApproval,
  getApproval,
} from "@/lib/missions/store";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("concurrent approval decisions", { skip: !hasDatabase }, () => {
  let userId: string;
  let runs = 0;

  before(async () => {
    const rows = (await db.execute(
      sql`INSERT INTO "User" (email) VALUES (${`race-${Date.now()}@example.test`}) RETURNING id`
    )) as unknown as { id: string }[];
    userId = rows[0]?.id ?? "";
    assert.ok(userId);
  });

  after(async () => {
    setStandaloneToolRunnerForTests(null);
    setStandaloneOwnerNoticeForTests(null);
    if (!userId) {
      return;
    }
    await db.execute(
      sql`DELETE FROM "MissionApproval" WHERE "userId" = ${userId}`
    );
    await db.execute(sql`DELETE FROM "User" WHERE id = ${userId}`);
    await db.$client.end({ timeout: 5 });
  });

  it("lets only the first decideApproval win", async () => {
    const [first, second] = await Promise.all([
      decideApproval("00000000-0000-0000-0000-000000000000", {
        decision: "approved",
      }),
      decideApproval("00000000-0000-0000-0000-000000000000", {
        decision: "rejected",
      }),
    ]);
    assert.equal(first, undefined);
    assert.equal(second, undefined);
  });

  it("lets only one of a web and a channel decision execute", async () => {
    setStandaloneToolRunnerForTests(() => {
      runs += 1;
      return Promise.resolve({ successful: true });
    });
    setStandaloneOwnerNoticeForTests(() => Promise.resolve());
    const approval = await createApproval({
      action: "send_outreach",
      deliver: false,
      missionId: null,
      payload: {
        chatId: "00000000-0000-4000-8000-000000000077",
        input: { recipient_email: "owner@example.test" },
        meetingId: "00000000-0000-4000-8000-000000000078",
        toolCallId: "call-race",
        toolName: "COMPOSIO_MULTI_EXECUTE_TOOL",
      },
      reason: "Held for a race test.",
      summary: "Race email",
      userId,
    });
    const [web, channel] = await Promise.all([
      decideMissionApproval({
        approvalId: approval.id,
        decision: "approved",
      }),
      decideMissionApproval({
        approvalId: approval.id,
        decision: "approved",
      }),
    ]);
    const winners = [web, channel].filter(Boolean);
    assert.equal(winners.length, 1);
    assert.equal(runs, 1);
    const stored = await getApproval(approval.id);
    assert.equal(stored?.status, "sent");
  });
});
