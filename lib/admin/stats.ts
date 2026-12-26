import "server-only";

import { sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { user } from "@/lib/db/schema";

// Guest accounts have emails like guest-123. Everything here is a count over the
// User table. Callers must pass requirePlatformOwner() first.
const GUEST = sql`${user.email} ~ '^guest-[0-9]+$'`;

export type PlatformTotals = {
  accounts: number;
  verified: number;
  guests: number;
  newLast7Days: number;
  newLast30Days: number;
  pendingDeletion: number;
};

export type DailySignups = { day: string; count: number }[];

export async function loadPlatformTotals(): Promise<PlatformTotals> {
  const [row] = await db
    .select({
      accounts: sql<number>`count(*)::int`,
      guests: sql<number>`count(*) filter (where ${GUEST})::int`,
      newLast7Days: sql<number>`count(*) filter (where ${user.createdAt} > now() - interval '7 days')::int`,
      newLast30Days: sql<number>`count(*) filter (where ${user.createdAt} > now() - interval '30 days')::int`,
      pendingDeletion: sql<number>`count(*) filter (where ${user.deletionRequestedAt} is not null)::int`,
      verified: sql<number>`count(*) filter (where ${user.emailVerified} and not (${GUEST}))::int`,
    })
    .from(user);

  return {
    accounts: row?.accounts ?? 0,
    guests: row?.guests ?? 0,
    newLast7Days: row?.newLast7Days ?? 0,
    newLast30Days: row?.newLast30Days ?? 0,
    pendingDeletion: row?.pendingDeletion ?? 0,
    verified: row?.verified ?? 0,
  };
}

// One entry per day for the last 30 days, with empty days filled in as zero,
// so the chart has no gaps.
export async function loadDailySignups(
  now: Date = new Date()
): Promise<DailySignups> {
  const rows = await db
    .select({
      count: sql<number>`count(*)::int`,
      day: sql<string>`to_char(date_trunc('day', ${user.createdAt}), 'YYYY-MM-DD')`,
    })
    .from(user)
    .where(sql`${user.createdAt} > now() - interval '30 days'`)
    .groupBy(sql`1`);

  const byDay = new Map(rows.map((r) => [r.day, r.count]));
  const days: DailySignups = [];
  for (let i = 29; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setUTCDate(d.getUTCDate() - i);
    const key = d.toISOString().slice(0, 10);
    days.push({ count: byDay.get(key) ?? 0, day: key });
  }
  return days;
}
