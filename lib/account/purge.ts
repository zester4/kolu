// biome-ignore-all lint/performance/noAwaitInLoops: deletes must stay sequential so foreign keys can clear in order.
import "server-only";

import { sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";

export const ACCOUNT_PURGE_GRACE_DAYS = 30;

type DueUser = { id: string };

export async function ownersDueForPurge(now = new Date()): Promise<DueUser[]> {
  const cutoff = new Date(
    now.getTime() - ACCOUNT_PURGE_GRACE_DAYS * 24 * 60 * 60 * 1000
  );
  const rows = (await db.execute(sql`
    SELECT id FROM "User"
    WHERE "deletionRequestedAt" IS NOT NULL
      AND "deletionRequestedAt" < ${cutoff.toISOString()}::timestamptz
    ORDER BY "deletionRequestedAt" ASC
    LIMIT 20
  `)) as unknown as DueUser[];
  return rows;
}

async function userOwnedTables() {
  const rows = (await db.execute(sql`
    SELECT table_name AS name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND column_name = 'userId'
    ORDER BY table_name
  `)) as unknown as { name: string }[];
  return rows.map((row) => row.name);
}

// Deletes one closed account after the grace period. Safe to run twice.
export async function purgeClosedAccount(
  userId: string,
  options: { dryRun?: boolean } = {}
) {
  const tables = await userOwnedTables();
  if (options.dryRun) {
    return { deleted: false, dryRun: true, tables: tables.length, userId };
  }
  let remaining = [...tables];
  for (
    let pass = 0;
    pass < tables.length + 2 && remaining.length > 0;
    pass += 1
  ) {
    const failed: string[] = [];
    for (const table of remaining) {
      try {
        await db.execute(
          sql`DELETE FROM ${sql.identifier(table)} WHERE "userId" = ${userId}`
        );
      } catch {
        failed.push(table);
      }
    }
    if (failed.length === remaining.length) {
      break;
    }
    remaining = failed;
  }
  await db.execute(sql`DELETE FROM "User" WHERE id = ${userId}`);
  return { deleted: true, dryRun: false, tables: tables.length, userId };
}

export async function purgeDueAccounts(options: { dryRun?: boolean } = {}) {
  const due = await ownersDueForPurge();
  const results: Awaited<ReturnType<typeof purgeClosedAccount>>[] = [];
  for (const owner of due) {
    results.push(await purgeClosedAccount(owner.id, options));
  }
  return results;
}
