import { and, count, desc, eq, inArray, lt } from "drizzle-orm";
import type { BlueprintData } from "@/lib/business-artifacts/types";
import "server-only";
import { db } from "@/lib/db/queries";
import {
  businessBlueprint,
  businessBlueprintRevision,
  mission,
  missionApproval,
  plan,
  task,
} from "@/lib/db/schema";

export async function getBlueprint(userId: string) {
  const [blueprint] = await db
    .select()
    .from(businessBlueprint)
    .where(eq(businessBlueprint.userId, userId))
    .limit(1);
  if (!blueprint) {
    return null;
  }

  const revisions = await db
    .select()
    .from(businessBlueprintRevision)
    .where(eq(businessBlueprintRevision.blueprintId, blueprint.id))
    .orderBy(desc(businessBlueprintRevision.version))
    .limit(50);

  return { ...blueprint, revisions };
}

// expectedVersion prevents two browser sessions from silently overwriting each
// other's work. The row lock serializes saves and keeps revision numbers unique.
export function saveBlueprint(
  userId: string,
  data: BlueprintData,
  expectedVersion: number
) {
  return db.transaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(businessBlueprint)
      .where(eq(businessBlueprint.userId, userId))
      .limit(1)
      .for("update");

    if ((current?.version ?? 0) !== expectedVersion) {
      return null;
    }

    const version = expectedVersion + 1;
    const status = "draft" as const;
    let blueprint: typeof businessBlueprint.$inferSelect;

    if (current) {
      [blueprint] = await tx
        .update(businessBlueprint)
        .set({ approvedAt: null, data, status, updatedAt: new Date(), version })
        .where(
          and(
            eq(businessBlueprint.id, current.id),
            eq(businessBlueprint.userId, userId)
          )
        )
        .returning();
    } else {
      [blueprint] = await tx
        .insert(businessBlueprint)
        .values({ data, status, userId, version })
        .returning();
    }

    await tx.insert(businessBlueprintRevision).values({
      blueprintId: blueprint.id,
      createdBy: userId,
      data,
      status,
      version,
    });
    return blueprint;
  });
}

export function approveBlueprint(userId: string, expectedVersion: number) {
  return db.transaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(businessBlueprint)
      .where(eq(businessBlueprint.userId, userId))
      .limit(1)
      .for("update");
    if (
      !current ||
      current.version !== expectedVersion ||
      current.status !== "draft"
    ) {
      return null;
    }

    const now = new Date();
    const [approved] = await tx
      .update(businessBlueprint)
      .set({ approvedAt: now, status: "approved", updatedAt: now })
      .where(
        and(
          eq(businessBlueprint.id, current.id),
          eq(businessBlueprint.userId, userId),
          eq(businessBlueprint.version, expectedVersion)
        )
      )
      .returning();

    await tx
      .update(businessBlueprintRevision)
      .set({ status: "approved" })
      .where(
        and(
          eq(businessBlueprintRevision.blueprintId, current.id),
          eq(businessBlueprintRevision.version, current.version)
        )
      );
    return approved;
  });
}

// Restoring never rewrites history: it creates a new draft revision containing
// the selected historical data.
export function restoreBlueprintRevision(
  userId: string,
  revisionVersion: number,
  expectedVersion: number
) {
  return db.transaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(businessBlueprint)
      .where(eq(businessBlueprint.userId, userId))
      .limit(1)
      .for("update");
    if (!current || current.version !== expectedVersion) {
      return null;
    }

    const [revision] = await tx
      .select()
      .from(businessBlueprintRevision)
      .where(
        and(
          eq(businessBlueprintRevision.blueprintId, current.id),
          eq(businessBlueprintRevision.version, revisionVersion)
        )
      )
      .limit(1);
    if (!revision) {
      return null;
    }

    const version = current.version + 1;
    const now = new Date();
    const [restored] = await tx
      .update(businessBlueprint)
      .set({
        approvedAt: null,
        data: revision.data,
        status: "draft",
        updatedAt: now,
        version,
      })
      .where(
        and(
          eq(businessBlueprint.id, current.id),
          eq(businessBlueprint.userId, userId)
        )
      )
      .returning();

    await tx.insert(businessBlueprintRevision).values({
      blueprintId: current.id,
      createdBy: userId,
      data: revision.data,
      status: "draft",
      version,
    });
    return restored;
  });
}

// Counts are database aggregates, not counts of a capped page of records.
export async function getBusinessDashboard(userId: string) {
  const now = new Date();
  const [
    openTasks,
    overdueTasks,
    activePlans,
    completedTasks,
    activeMissions,
    pendingApprovals,
    recentTasks,
    recentMissions,
    approvals,
  ] = await Promise.all([
      db
        .select({ value: count() })
        .from(task)
        .where(
          and(
            eq(task.userId, userId),
            inArray(task.status, ["open", "in_progress"])
          )
        ),
      db
        .select({ value: count() })
        .from(task)
        .where(
          and(
            eq(task.userId, userId),
            inArray(task.status, ["open", "in_progress"]),
            lt(task.dueAt, now)
          )
        ),
      db
        .select({ value: count() })
        .from(plan)
        .where(and(eq(plan.userId, userId), eq(plan.status, "active"))),
      db
        .select({ value: count() })
        .from(task)
        .where(and(eq(task.userId, userId), eq(task.status, "done"))),
      db
        .select({ value: count() })
        .from(mission)
        .where(
          and(
            eq(mission.userId, userId),
            inArray(mission.status, ["active", "waiting", "paused"])
          )
        ),
      db
        .select({ value: count() })
        .from(missionApproval)
        .where(
          and(
            eq(missionApproval.userId, userId),
            eq(missionApproval.status, "pending")
          )
        ),
      db
        .select({
          dueAt: task.dueAt,
          id: task.id,
          priority: task.priority,
          status: task.status,
          title: task.title,
          updatedAt: task.updatedAt,
        })
        .from(task)
        .where(
          and(
            eq(task.userId, userId),
            inArray(task.status, ["open", "in_progress"])
          )
        )
        .orderBy(desc(task.updatedAt))
        .limit(8),
      db
        .select({
          cycles: mission.cycles,
          id: mission.id,
          status: mission.status,
          title: mission.title,
          updatedAt: mission.updatedAt,
        })
        .from(mission)
        .where(
          and(
            eq(mission.userId, userId),
            inArray(mission.status, ["active", "waiting", "paused"])
          )
        )
        .orderBy(desc(mission.updatedAt))
        .limit(5),
      db
        .select({
          action: missionApproval.action,
          createdAt: missionApproval.createdAt,
          id: missionApproval.id,
          summary: missionApproval.summary,
        })
        .from(missionApproval)
        .where(
          and(
            eq(missionApproval.userId, userId),
            eq(missionApproval.status, "pending")
          )
        )
        .orderBy(desc(missionApproval.createdAt))
        .limit(5),
    ]);

  return {
    activeMissionsList: recentMissions,
    metrics: {
      activeMissions: activeMissions[0]?.value ?? 0,
      activePlans: activePlans[0]?.value ?? 0,
      completedTasks: completedTasks[0]?.value ?? 0,
      openTasks: openTasks[0]?.value ?? 0,
      overdueTasks: overdueTasks[0]?.value ?? 0,
      pendingApprovals: pendingApprovals[0]?.value ?? 0,
    },
    pendingApprovalsList: approvals,
    recentTasks,
  };
}
