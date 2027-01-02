import assert from "node:assert/strict";
import { after, afterEach, before, describe, it } from "node:test";
import { sql } from "drizzle-orm";
import {
  HEAL_APPROVED_MAX_AGE_MS,
  healApprovedApprovals,
  healNotice,
} from "@/lib/approvals/heal";
import { db } from "@/lib/db/queries";
import { missionApproval } from "@/lib/db/schema";
import {
  setStandaloneOwnerNoticeForTests,
  setStandaloneToolRunnerForTests,
} from "@/lib/missions/standalone-execute";
import { createApproval, getApproval } from "@/lib/missions/store";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("heal notice", () => {
  it("names the recipient of a stuck policy email", () => {
    assert.equal(
      healNotice({
        input: {
          tools: [{ arguments: { recipient_email: "treffboar@gmail.com" } }],
        },
      }),
      "Approved earlier and now sent to treffboar@gmail.com."
    );
  });
});

describe("heal approved approvals", { skip: !hasDatabase }, () => {
  let userId: string;
  let runs = 0;

  before(async () => {
    const rows = (await db.execute(
      sql`INSERT INTO "User" (email) VALUES (${`heal-${Date.now()}@example.test`}) RETURNING id`
    )) as unknown as { id: string }[];
    userId = rows[0]?.id ?? "";
    assert.ok(userId);
  });

  afterEach(() => {
    setStandaloneToolRunnerForTests(null);
    setStandaloneOwnerNoticeForTests(null);
    runs = 0;
  });

  after(async () => {
    if (!userId) {
      return;
    }
    await db.execute(
      sql`DELETE FROM "MissionApproval" WHERE "userId" = ${userId}`
    );
    await db.execute(sql`DELETE FROM "User" WHERE id = ${userId}`);
    await db.$client.end({ timeout: 5 });
  });

  async function stuckApproval() {
    const approval = await createApproval({
      action: "send_outreach",
      deliver: false,
      missionId: null,
      payload: {
        input: {
          tools: [{ arguments: { recipient_email: "treffboar@gmail.com" } }],
        },
        meetingId: "00000000-0000-4000-8000-000000000099",
        toolName: "COMPOSIO_MULTI_EXECUTE_TOOL",
      },
      reason: "Held for a heal test.",
      summary: "Policy email",
      userId,
    });
    await db
      .update(missionApproval)
      .set({ decidedAt: new Date(), status: "approved" })
      .where(sql`${missionApproval.id} = ${approval.id}`);
    return approval;
  }

  it("sends a stuck approved row once", async () => {
    setStandaloneToolRunnerForTests(({ payload }) => {
      if (JSON.stringify(payload).includes("treffboar@gmail.com")) {
        runs += 1;
      }
      return Promise.resolve({ successful: true });
    });
    setStandaloneOwnerNoticeForTests(() => Promise.resolve());
    const approval = await stuckApproval();
    await Promise.all([healApprovedApprovals(), healApprovedApprovals()]);
    await healApprovedApprovals();
    assert.equal(runs, 1);
    const stored = await getApproval(approval.id);
    assert.equal(stored?.status, "sent");
  });

  it("does not execute a row decided more than 7 days ago", async () => {
    setStandaloneToolRunnerForTests(({ payload }) => {
      if (JSON.stringify(payload).includes("treffboar@gmail.com")) {
        runs += 1;
      }
      return Promise.resolve({ successful: true });
    });
    const approval = await stuckApproval();
    const old = new Date(Date.now() - HEAL_APPROVED_MAX_AGE_MS - 60_000);
    await db
      .update(missionApproval)
      .set({ decidedAt: old })
      .where(sql`${missionApproval.id} = ${approval.id}`);
    await healApprovedApprovals();
    assert.equal(runs, 0);
    const stored = await getApproval(approval.id);
    assert.equal(stored?.status, "approved");
  });
});
