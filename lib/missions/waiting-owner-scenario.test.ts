import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { mission, missionApproval } from "@/lib/db/schema";
import {
  enableDecisions,
  mockDecisionTransport,
  resetDecisionTransport,
  restoreEnv,
  snapshotEnv,
} from "@/lib/decisions/test-helpers";
import { evaluateMissionDone } from "@/lib/missions/planner";
import { decideMissionApproval } from "@/lib/missions/service";
import { ownerWaitStateStep, runCycleStep } from "@/lib/missions/steps";
import {
  createApproval,
  createMission,
  getMission,
  listMissionEvents,
  recordMissionEvent,
  setMissionStatus,
  setRunId,
} from "@/lib/missions/store";
import { restartIfOrphaned, runMissionWatchdog } from "@/lib/missions/watchdog";
import { runMission } from "@/lib/missions/workflow";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

after(async () => {
  if (hasDatabase) {
    await db.$client.end({ timeout: 5 });
  }
});

function fakeWorkflow(missionId: string, runId: string, startCycle: number) {
  const saved = new Map<string, unknown>();
  return {
    requestPayload: { missionId, startCycle },
    run: async <T>(name: string, fn: () => Promise<T>) => {
      if (saved.has(name)) {
        return saved.get(name) as T;
      }
      const value = await fn();
      saved.set(name, value);
      return value;
    },
    sleep: async () => undefined,
    waitForEvent: async () => ({ eventData: null, timeout: true }),
    workflowRunId: `wfr_${runId}`,
  };
}

async function seedUser(prefix: string) {
  const rows = (await db.execute(
    sql`INSERT INTO "User" (email) VALUES (${`${prefix}-${Date.now()}-${Math.random()}@example.test`}) RETURNING id`
  )) as unknown as { id: string }[];
  const userId = rows[0]?.id;
  assert.ok(userId);
  return userId;
}

describe("five-cycle mission waiting on the owner", {
  skip: !hasDatabase,
}, () => {
  let userId: string;

  before(async () => {
    userId = await seedUser("wait");
  });

  after(async () => {
    await db.execute(sql`DELETE FROM "Mission" WHERE "userId" = ${userId}`);
    await db.execute(sql`DELETE FROM "User" WHERE id = ${userId}`);
  });

  it("enters waiting_owner after cycle 5, sends one waiting notice, and never starts cycle 6", async () => {
    const created = await createMission({
      goal: "SelitHub: customer win-back plan",
      rules: { cycleEveryMinutes: 10, maxCycles: 5 },
      title: "SelitHub: customer win-back plan",
      userId,
    });
    const runId = `mission-${created.id}-run`;
    await setRunId(created.id, runId);
    await db
      .update(mission)
      .set({ cycles: 4, status: "active" })
      .where(sql`${mission.id} = ${created.id}`);

    const approval = await createApproval({
      action: "send_outreach",
      missionId: created.id,
      payload: {
        contact: "alex@selithub.example",
        input: { body: "Win-back draft", to: "alex@selithub.example" },
        toolName: "GMAIL_SEND_EMAIL",
      },
      reason: "The win-back email needs the owner's approval.",
      summary: "Send the win-back email to alex@selithub.example.",
      userId,
    });
    await recordMissionEvent({
      kind: "note",
      missionId: created.id,
      summary: `Waiting for ${approval.id}: waiting on the owner's decision`,
    });
    await recordMissionEvent({
      data: {
        approvalIds: [approval.id],
        cycle: 5,
        done: false,
        modelSteps: 1,
        summary: "Raised one approval and recorded waiting on the owner.",
      },
      kind: "cycle",
      missionId: created.id,
      summary:
        "Cycle 5: Raised one approval and recorded waiting on the owner.",
    });
    await recordMissionEvent({
      data: { runId: `wfr_${runId}` },
      kind: "started",
      missionId: created.id,
      summary: "Mission run began.",
    });

    const result = await runMission(
      fakeWorkflow(created.id, runId, 5) as never
    );
    assert.equal(result.status, "waiting_owner");

    const row = await getMission(created.id);
    assert.equal(row?.status, "waiting_owner");
    assert.equal(row?.cycles, 5);

    const { events } = await listMissionEvents(created.id, { limit: 50 });
    const waitingNotices = events.filter(
      (event) =>
        event.kind === "notify" &&
        event.summary ===
          "Mission finished. All 5 cycles done; 1 approval is waiting for you in Missions."
    );
    assert.equal(waitingNotices.length, 1);
    assert.equal(
      events.some((event) => /cycle 6/i.test(event.summary)),
      false
    );
    assert.equal(
      events.some((event) =>
        event.summary.includes("before the goal was complete")
      ),
      false
    );

    await db
      .update(mission)
      .set({ updatedAt: new Date(Date.now() - 20 * 60 * 1000) })
      .where(sql`${mission.id} = ${created.id}`);
    const watchdog = await runMissionWatchdog(
      new Date(Date.now() + 20 * 60 * 1000)
    );
    const current = await getMission(created.id);
    assert.equal(current?.status, "waiting_owner");
    assert.equal(current?.cycles, 5);
    assert.ok(watchdog.checked >= 1);

    const again = await runMission(fakeWorkflow(created.id, runId, 5) as never);
    assert.equal(again.status, "waiting_owner");
    const later = await listMissionEvents(created.id, { limit: 50 });
    assert.equal(
      later.events.filter(
        (event) =>
          event.kind === "notify" &&
          event.summary.startsWith("Mission finished. All 5 cycles done")
      ).length,
      1
    );
  });

  it("lets missionDone finish when Jev is unsure and only the owner is left", async () => {
    const saved = snapshotEnv();
    enableDecisions();
    mockDecisionTransport(() => ({
      answers: [{ name: "complete", probability: 0.47, type: "predicate" }],
    }));
    try {
      const created = await createMission({
        goal: "SelitHub: customer win-back plan",
        rules: { maxCycles: 5 },
        title: "Win-back",
        userId,
      });
      const approval = await createApproval({
        action: "send_outreach",
        missionId: created.id,
        payload: { contact: "alex@selithub.example" },
        reason: "The send waits for the owner.",
        summary: "Send the win-back email.",
        userId,
      });
      await recordMissionEvent({
        kind: "note",
        missionId: created.id,
        summary: `Waiting for ${approval.id}: waiting on the owner's decision`,
      });
      const verdict = await evaluateMissionDone({
        mission: created,
        planState: {
          plan: { id: created.id, objective: created.goal },
          steps: [
            {
              id: "step-1",
              position: 1,
              status: "pending",
              title: "Send the win-back email",
            },
          ],
        },
        summary: "Draft ready; waiting on the owner.",
      });
      assert.deepEqual(verdict, { ok: true });
    } finally {
      resetDecisionTransport();
      restoreEnv(saved);
    }
  });

  it("replays cycle 5 through runCycleStep without planning again", async () => {
    const created = await createMission({
      goal: "Replay cycle 5",
      rules: { maxCycles: 5 },
      title: "Replay",
      userId,
    });
    await recordMissionEvent({
      data: {
        approvalIds: [],
        cycle: 5,
        done: false,
        modelSteps: 1,
        summary: "Waiting on the owner.",
      },
      kind: "cycle",
      missionId: created.id,
      summary: "Cycle 5: Waiting on the owner.",
    });
    const replayed = await runCycleStep(created.id, 5);
    assert.equal(replayed.summary, "Waiting on the owner.");
    const state = await ownerWaitStateStep(created.id);
    assert.equal(state.cycles, 0);
  });
});

describe("watchdog restartIfOrphaned", { skip: !hasDatabase }, () => {
  let userId: string;

  before(async () => {
    userId = await seedUser("dog");
  });

  after(async () => {
    await db.execute(sql`DELETE FROM "Mission" WHERE "userId" = ${userId}`);
    await db.execute(sql`DELETE FROM "User" WHERE id = ${userId}`);
  });

  async function watchdogRow(missionId: string) {
    const row = await getMission(missionId);
    assert.ok(row);
    return {
      createdAt: row.createdAt,
      cycles: row.cycles,
      id: row.id,
      lastEventAt: null,
      rules: row.rules,
      runId: row.runId,
      stallNotifiedAt: row.stallNotifiedAt,
      startAt: row.startAt,
      status: row.status,
      title: row.title,
      updatedAt: new Date(Date.now() - 20 * 60 * 1000),
      userId: row.userId,
      waitKey: row.waitKey,
    };
  }

  it("does not restart when cycles are at the limit", async () => {
    const created = await createMission({
      goal: "Limit",
      rules: { maxCycles: 5 },
      title: "Limit",
      userId,
    });
    await setRunId(created.id, `mission-${created.id}-limit`);
    await db
      .update(mission)
      .set({
        cycles: 5,
        updatedAt: new Date(Date.now() - 20 * 60 * 1000),
      })
      .where(sql`${mission.id} = ${created.id}`);
    const restarted = await restartIfOrphaned(
      await watchdogRow(created.id),
      new Date()
    );
    assert.equal(restarted, true);
    const row = await getMission(created.id);
    assert.equal(row?.status, "completed");
    assert.equal(row?.cycles, 5);
    const { events } = await listMissionEvents(created.id, { limit: 20 });
    assert.equal(
      events.some((event) => event.kind === "restarted"),
      false
    );
    assert.match(
      events.find((event) => event.kind === "notify")?.summary ?? "",
      /Reached the cycle limit of 5/
    );
  });

  it("does not restart when waiting on an approval", async () => {
    const created = await createMission({
      goal: "Wait",
      rules: { maxCycles: 5 },
      title: "Wait",
      userId,
    });
    await setRunId(created.id, `mission-${created.id}-wait`);
    await createApproval({
      action: "send_outreach",
      missionId: created.id,
      payload: { toolName: "GMAIL_SEND_EMAIL" },
      reason: "Needs the owner.",
      summary: "Send the draft.",
      userId,
    });
    await setMissionStatus(created.id, "waiting_owner");
    const restarted = await restartIfOrphaned(
      await watchdogRow(created.id),
      new Date()
    );
    assert.equal(restarted, false);
    const row = await getMission(created.id);
    assert.equal(row?.status, "waiting_owner");
  });

  it("still restarts a genuinely never-started run below the limit", async () => {
    const created = await createMission({
      goal: "Orphan",
      rules: { maxCycles: 5 },
      title: "Orphan",
      userId,
    });
    await setRunId(created.id, `mission-${created.id}-orphan`);
    await db
      .update(mission)
      .set({
        cycles: 2,
        updatedAt: new Date(Date.now() - 20 * 60 * 1000),
      })
      .where(sql`${mission.id} = ${created.id}`);
    const restarted = await restartIfOrphaned(
      await watchdogRow(created.id),
      new Date()
    );
    assert.equal(restarted, true);
    const { events } = await listMissionEvents(created.id, { limit: 20 });
    assert.equal(
      events.some((event) => event.kind === "restarted"),
      true
    );
    const row = await getMission(created.id);
    assert.equal(row?.cycles, 2);
    assert.notEqual(row?.runId, `mission-${created.id}-orphan`);
  });
});

describe("approval resume against a waiting mission", {
  skip: !hasDatabase,
}, () => {
  let userId: string;

  before(async () => {
    userId = await seedUser("resume");
  });

  after(async () => {
    await db.execute(sql`DELETE FROM "Mission" WHERE "userId" = ${userId}`);
    await db.execute(sql`DELETE FROM "User" WHERE id = ${userId}`);
  });

  async function waitingMission() {
    const created = await createMission({
      goal: "Send the win-back",
      rules: { maxCycles: 5 },
      title: "Win-back",
      userId,
    });
    await setRunId(created.id, `mission-${created.id}-dead`);
    await db
      .update(mission)
      .set({ cycles: 5, status: "waiting_owner" })
      .where(sql`${mission.id} = ${created.id}`);
    const approval = await createApproval({
      action: "send_outreach",
      missionId: created.id,
      payload: { contact: "alex@selithub.example" },
      reason: "Permission to send the win-back email.",
      summary: "Send the win-back email.",
      userId,
    });
    return { approval, created };
  }

  it("approve executes once and completes with an accurate message", async () => {
    const { approval, created } = await waitingMission();
    const first = await decideMissionApproval({
      approvalId: approval.id,
      decision: "approved",
    });
    assert.ok(first);
    const second = await decideMissionApproval({
      approvalId: approval.id,
      decision: "approved",
    });
    assert.equal(second, null);
    const row = await getMission(created.id);
    assert.equal(row?.status, "completed");
    const { events } = await listMissionEvents(created.id, { limit: 30 });
    const finishes = events.filter(
      (event) =>
        event.kind === "notify" &&
        event.summary ===
          "Mission finished. Approved and sent to alex@selithub.example."
    );
    assert.equal(finishes.length, 1);
    const granted = events.filter((event) => event.kind === "approved");
    assert.equal(granted.length, 1);
  });

  it("decline completes with nothing sent", async () => {
    const { approval, created } = await waitingMission();
    await decideMissionApproval({
      approvalId: approval.id,
      decision: "rejected",
    });
    const row = await getMission(created.id);
    assert.equal(row?.status, "completed");
    const { events } = await listMissionEvents(created.id, { limit: 30 });
    assert.equal(
      events.some(
        (event) =>
          event.kind === "notify" &&
          event.summary ===
            "Mission finished. You declined, so nothing was sent."
      ),
      true
    );
    assert.equal(
      events.some((event) => event.summary.includes("Goal reached")),
      false
    );
  });

  it("expiry uses a genuine expired approval and sends nothing", async () => {
    const { approval, created } = await waitingMission();
    await db
      .update(missionApproval)
      .set({
        expiresAt: new Date(Date.now() - 60_000),
        status: "pending",
      })
      .where(sql`${missionApproval.id} = ${approval.id}`);
    const { resumeMissionAfterApproval } = await import(
      "@/lib/missions/approval-resume"
    );
    const { expireApproval } = await import("@/lib/missions/store");
    await expireApproval(approval.id);
    const outcome = await resumeMissionAfterApproval({
      approvalId: approval.id,
      decision: "expired",
    });
    assert.equal(outcome, "expired");
    const again = await resumeMissionAfterApproval({
      approvalId: approval.id,
      decision: "expired",
    });
    assert.equal(again, "noop");
    const row = await getMission(created.id);
    assert.equal(row?.status, "completed");
    const { events } = await listMissionEvents(created.id, { limit: 30 });
    assert.equal(
      events.filter(
        (event) =>
          event.kind === "notify" &&
          event.summary ===
            "Mission finished. The approval expired, so nothing was sent."
      ).length,
      1
    );
  });
});
