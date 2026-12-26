import "server-only";

import { sql } from "drizzle-orm";
import { db } from "@/lib/db/queries";
import { maskEmail } from "./metrics";

// Read-only owner queries for the Operations and Accounts pages. They return
// counts and masked fields only: no message text, call transcripts, mission
// goals, meeting links, or lead contact details. Each runs only after the owner
// check in the owner shell.

export type Group = { key: string; count: number };

function rowsOf<T>(result: unknown): T[] {
  return Array.from(result as Iterable<T>);
}

async function groups(query: ReturnType<typeof sql>): Promise<Group[]> {
  const result = await db.execute(query);
  return rowsOf<{ key: string | null; count: number }>(result).map((r) => ({
    count: Number(r.count),
    key: r.key ?? "none",
  }));
}

async function scalar(query: ReturnType<typeof sql>): Promise<number> {
  const [row] = rowsOf<{ n: number }>(await db.execute(query));
  return Number(row?.n ?? 0);
}

export type Operations = {
  missionsByStatus: Group[];
  missionsFailing24h: number;
  meetingsByStatus: Group[];
  meetingErrors14d: number;
  recipeRuns24hByStatus: Group[];
  autopilotsByStatus: Group[];
  autopilotSpentCents: number;
  leadsByStatus: Group[];
  touches7d: number;
  replies7d: number;
  channelsByProvider: Group[];
  sandboxesByState: Group[];
  workspaceRoles: Group[];
  noticesByDelivery7d: Group[];
  doNotCall: number;
};

export async function loadOperations(): Promise<Operations> {
  const [
    missionsByStatus,
    missionsFailing24h,
    meetingsByStatus,
    meetingErrors14d,
    recipeRuns24hByStatus,
    autopilotsByStatus,
    autopilotSpent,
    leadsByStatus,
    touches7d,
    replies7d,
    channelsByProvider,
    sandboxesByState,
    workspaceRoles,
    noticesByDelivery7d,
    doNotCall,
  ] = await Promise.all([
    groups(
      sql`select status as key, count(*)::int as count from "Mission" group by 1 order by 2 desc`
    ),
    scalar(
      sql`select count(*)::int as n from "Mission" where "lastError" is not null and "updatedAt" > now() - interval '24 hours'`
    ),
    groups(
      sql`select status as key, count(*)::int as count from "Meeting" where "createdAt" > now() - interval '14 days' group by 1 order by 2 desc`
    ),
    scalar(
      sql`select count(*)::int as n from "Meeting" where error is not null and "createdAt" > now() - interval '14 days'`
    ),
    groups(
      sql`select status as key, count(*)::int as count from "RecipeRun" where "createdAt" > now() - interval '24 hours' group by 1 order by 2 desc`
    ),
    groups(
      sql`select status as key, count(*)::int as count from "Autopilot" group by 1 order by 2 desc`
    ),
    scalar(
      sql`select coalesce(sum("spentCents"), 0)::int as n from "Autopilot"`
    ),
    groups(
      sql`select status as key, count(*)::int as count from "AutopilotLead" group by 1 order by 2 desc`
    ),
    scalar(
      sql`select count(*)::int as n from "AutopilotTouch" where "sentAt" > now() - interval '7 days'`
    ),
    scalar(
      sql`select count(*)::int as n from "AutopilotTouch" where "replyAt" is not null and "sentAt" > now() - interval '7 days'`
    ),
    groups(
      sql`select provider as key, count(*)::int as count from "ChannelConnection" group by 1 order by 2 desc`
    ),
    groups(
      sql`select state as key, count(*)::int as count from "AgentSandbox" where "deletedAt" is null group by 1 order by 2 desc`
    ),
    groups(
      sql`select role as key, count(*)::int as count from "WorkspaceMember" group by 1 order by 2 desc`
    ),
    groups(
      sql`select delivered as key, count(*)::int as count from "OwnerNotice" where "createdAt" > now() - interval '7 days' group by 1 order by 2 desc`
    ),
    scalar(sql`select count(*)::int as n from "VoiceDoNotCall"`),
  ]);

  return {
    autopilotSpentCents: autopilotSpent,
    autopilotsByStatus,
    channelsByProvider,
    doNotCall,
    leadsByStatus,
    meetingErrors14d,
    meetingsByStatus,
    missionsByStatus,
    missionsFailing24h,
    noticesByDelivery7d,
    recipeRuns24hByStatus,
    replies7d,
    sandboxesByState,
    touches7d,
    workspaceRoles,
  };
}

export type AccountRow = {
  id: string;
  email: string;
  createdAt: Date;
  onboarded: boolean;
  verified: boolean;
  plan: string | null;
  status: string | null;
  chats: number;
  calls: number;
  missions: number;
};

// The most recent accounts, newest first. Emails are masked, as on the overview.
export async function loadAccounts(limit = 100): Promise<AccountRow[]> {
  const result = await db.execute(sql`
    select
      u.id::text as id,
      u.email as email,
      u."createdAt" as "createdAt",
      u."onboardedAt" is not null as onboarded,
      u."emailVerified" as verified,
      u."subscriptionPlan" as plan,
      u."subscriptionStatus" as status,
      (select count(*)::int from "Chat" c where c."userId" = u.id) as chats,
      (select count(*)::int from "VoiceCall" v where v."userId" = u.id) as calls,
      (select count(*)::int from "Mission" m where m."userId" = u.id) as missions
    from "User" u
    where u.email !~ '^guest-[0-9]+$'
    order by u."createdAt" desc
    limit ${limit}
  `);
  return rowsOf<Record<string, unknown>>(result).map((r) => ({
    calls: Number(r.calls),
    chats: Number(r.chats),
    createdAt: new Date(r.createdAt as string),
    email: maskEmail(String(r.email ?? "")),
    id: String(r.id),
    missions: Number(r.missions),
    onboarded: Boolean(r.onboarded),
    plan: (r.plan as string | null) ?? null,
    status: (r.status as string | null) ?? null,
    verified: Boolean(r.verified),
  }));
}
