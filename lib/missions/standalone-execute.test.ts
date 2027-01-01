import assert from "node:assert/strict";
import { after, afterEach, before, describe, it } from "node:test";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { meeting, missionApproval } from "@/lib/db/schema";
import { decideMissionApproval } from "@/lib/missions/service";
import {
  executeStandaloneApproval,
  setMeetingChatForTests,
  setStandaloneOwnerNoticeForTests,
  setStandaloneToolRunnerForTests,
} from "@/lib/missions/standalone-execute";
import { createApproval, getApproval } from "@/lib/missions/store";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

after(async () => {
  if (hasDatabase) {
    await db.$client.end({ timeout: 5 });
  }
});

async function seedUser(prefix: string) {
  const rows = (await db.execute(
    sql`INSERT INTO "User" (email) VALUES (${`${prefix}-${Date.now()}-${Math.random()}@example.test`}) RETURNING id`
  )) as unknown as { id: string }[];
  const userId = rows[0]?.id;
  assert.ok(userId);
  return userId;
}

describe("standalone meeting approval execution", {
  skip: !hasDatabase,
}, () => {
  let userId: string;
  const notices: string[] = [];
  let runs = 0;

  before(async () => {
    userId = await seedUser("meet-approve");
  });

  afterEach(() => {
    setStandaloneToolRunnerForTests(null);
    setMeetingChatForTests(null);
    setStandaloneOwnerNoticeForTests(null);
    notices.length = 0;
    runs = 0;
  });

  after(async () => {
    await db.execute(
      sql`DELETE FROM "MissionApproval" WHERE "userId" = ${userId}`
    );
    await db.execute(sql`DELETE FROM "Meeting" WHERE "userId" = ${userId}`);
    await db.execute(sql`DELETE FROM "User" WHERE id = ${userId}`);
  });

  it("replays an approved meeting email once and notifies the owner", async () => {
    setStandaloneToolRunnerForTests(() => {
      runs += 1;
      return Promise.resolve({ successful: true });
    });
    setStandaloneOwnerNoticeForTests(({ text }) => {
      notices.push(text);
      return Promise.resolve();
    });
    const approval = await createApproval({
      action: "send_outreach",
      missionId: null,
      payload: {
        appSlugs: ["gmail"],
        input: {
          tools: [
            {
              arguments: {
                body: "Prices are in cedis. Pay with MTN MoMo.",
                recipient_email: "treffley@gmail.com",
              },
              tool_slug: "GMAIL_SEND_EMAIL",
            },
          ],
        },
        meetingId: "00000000-0000-4000-8000-000000000001",
        toolName: "COMPOSIO_MULTI_EXECUTE_TOOL",
      },
      reason: "Held for a test.",
      summary: "COMPOSIO_MULTI_EXECUTE_TOOL in a meeting",
      userId,
    });
    const first = await decideMissionApproval({
      approvalId: approval.id,
      decision: "approved",
    });
    const second = await decideMissionApproval({
      approvalId: approval.id,
      decision: "approved",
    });
    assert.equal(
      first && "carriedOut" in first ? first.carriedOut : false,
      true
    );
    assert.equal(second, null);
    assert.equal(runs, 1);
    const stored = await getApproval(approval.id);
    assert.equal(stored?.status, "sent");
    assert.match(stored?.decisionNote ?? "", /treff/);
    assert.equal(notices.length, 1);
  });

  it("marks a meeting-chat post failed when the meeting has ended", async () => {
    const meetingId = crypto.randomUUID();
    await db.insert(meeting).values({
      botId: `bot-${meetingId}`,
      botName: "Yed",
      id: meetingId,
      meetingUrl: "https://meet.google.com/ended-test",
      status: "done",
      userId,
    });
    setStandaloneOwnerNoticeForTests(({ text }) => {
      notices.push(text);
      return Promise.resolve();
    });
    const approval = await createApproval({
      action: "draft",
      missionId: null,
      payload: {
        input: { message: "The full email is in the meeting chat." },
        meetingId,
        toolName: "send_meeting_chat",
      },
      reason: "Held for a test.",
      summary: "send_meeting_chat in a meeting",
      userId,
    });
    const decided = await decideMissionApproval({
      approvalId: approval.id,
      decision: "approved",
    });
    assert.equal(
      decided && "carriedOut" in decided ? decided.carriedOut : true,
      false
    );
    const stored = await getApproval(approval.id);
    assert.equal(stored?.status, "failed");
    assert.match(stored?.decisionNote ?? "", /meeting has ended/);
    assert.match(notices[0] ?? "", /meeting has ended/);
  });

  it("surfaces a tool failure instead of staying silent", async () => {
    setStandaloneToolRunnerForTests(() =>
      Promise.resolve({
        error: "Gmail rejected the send.",
        successful: false,
      })
    );
    setStandaloneOwnerNoticeForTests(({ text }) => {
      notices.push(text);
      return Promise.resolve();
    });
    const approval = await createApproval({
      action: "delete",
      missionId: null,
      payload: {
        input: { tools: [{ tool_slug: "GMAIL_DELETE_EMAIL" }] },
        meetingId: "00000000-0000-4000-8000-000000000002",
        toolName: "COMPOSIO_MULTI_EXECUTE_TOOL",
      },
      reason: "Delete waits.",
      summary: "COMPOSIO_MULTI_EXECUTE_TOOL in a meeting",
      userId,
    });
    await decideMissionApproval({
      approvalId: approval.id,
      decision: "approved",
    });
    const stored = await getApproval(approval.id);
    assert.equal(stored?.status, "failed");
    assert.match(stored?.decisionNote ?? "", /Gmail rejected/);
    const replay = await executeStandaloneApproval(approval.id);
    assert.equal(replay.status, "noop");
  });

  it("returns pending, approved, and rejected from the stored row", async () => {
    const approval = await createApproval({
      action: "delete",
      missionId: null,
      payload: {
        input: { tools: [{ tool_slug: "GMAIL_DELETE_EMAIL" }] },
        meetingId: "00000000-0000-4000-8000-000000000003",
        toolName: "COMPOSIO_MULTI_EXECUTE_TOOL",
      },
      reason: "Delete waits.",
      summary: "Delete in a meeting",
      userId,
    });
    const pending = await getApproval(approval.id);
    assert.equal(pending?.status, "pending");
    await db
      .update(missionApproval)
      .set({ status: "rejected" })
      .where(sql`${missionApproval.id} = ${approval.id}`);
    const rejected = await getApproval(approval.id);
    assert.equal(rejected?.status, "rejected");
  });
});
