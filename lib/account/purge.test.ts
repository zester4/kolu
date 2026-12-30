import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { sql } from "drizzle-orm";
import { ownersDueForPurge, purgeClosedAccount } from "@/lib/account/purge";
import { db } from "@/lib/db/queries";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

describe("closed account purge", { skip: !hasDatabase }, () => {
  let dueId: string;
  let recentId: string;

  before(async () => {
    const stamp = Date.now();
    const rows = (await db.execute(sql`
      INSERT INTO "User" (email, "deletionRequestedAt")
      VALUES
        (${`purge-due-${stamp}@example.test`}, now() - interval '40 days'),
        (${`purge-recent-${stamp}@example.test`}, now() - interval '2 days')
      RETURNING id, email
    `)) as unknown as { email: string; id: string }[];
    dueId = rows.find((row) => row.email.startsWith("purge-due"))?.id ?? "";
    recentId =
      rows.find((row) => row.email.startsWith("purge-recent"))?.id ?? "";
  });

  after(async () => {
    await db.execute(
      sql`DELETE FROM "User" WHERE id = ${dueId} OR id = ${recentId}`
    );
  });

  it("lists only accounts past the grace period", async () => {
    const due = await ownersDueForPurge();
    assert.ok(due.some((row) => row.id === dueId));
    assert.equal(
      due.some((row) => row.id === recentId),
      false
    );
  });

  it("dry-run leaves the account in place", async () => {
    const result = await purgeClosedAccount(dueId, { dryRun: true });
    assert.equal(result.deleted, false);
    const rows = (await db.execute(
      sql`SELECT id FROM "User" WHERE id = ${dueId}`
    )) as unknown as { id: string }[];
    assert.equal(rows.length, 1);
  });

  it("deletes a due account and is safe to run twice", async () => {
    await purgeClosedAccount(dueId);
    await purgeClosedAccount(dueId);
    const rows = (await db.execute(
      sql`SELECT id FROM "User" WHERE id = ${dueId}`
    )) as unknown as { id: string }[];
    assert.equal(rows.length, 0);
  });
});
