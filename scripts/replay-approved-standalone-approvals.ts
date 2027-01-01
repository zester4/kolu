// Replay meeting, call, and other standalone approvals that were marked
// approved but never executed. This is not a migration and it does not run
// on deploy. Do not point it at production unless an owner asks.
//
//   pnpm exec tsx --conditions=react-server scripts/replay-approved-standalone-approvals.ts
//   pnpm exec tsx --conditions=react-server scripts/replay-approved-standalone-approvals.ts --yes
//
// Without --yes the script only lists matching rows.

import {
  executeStandaloneApproval,
  listStuckStandaloneApprovals,
} from "../lib/missions/standalone-execute";

const APPLY = process.argv.includes("--yes");

async function main() {
  if (!process.env.POSTGRES_URL) {
    throw new Error("POSTGRES_URL is required.");
  }
  const rows = await listStuckStandaloneApprovals();
  console.log(
    `Found ${rows.length} standalone approval(s) still marked approved.`
  );
  for (const row of rows) {
    const payload = row.payload ?? {};
    console.log(
      `- ${row.id} ${row.summary} tool=${String(payload.toolName ?? "")} meeting=${String(payload.meetingId ?? "")} call=${String(payload.callId ?? "")}`
    );
  }
  if (!APPLY) {
    console.log("Re-run with --yes to execute those approvals once each.");
    return;
  }
  await replayRows(rows, 0);
}

async function replayRows(
  rows: Awaited<ReturnType<typeof listStuckStandaloneApprovals>>,
  index: number
): Promise<void> {
  const row = rows.at(index);
  if (!row) {
    return;
  }
  const outcome = await executeStandaloneApproval(row.id);
  console.log(`${row.id}: ${outcome.status} ${outcome.note}`);
  await replayRows(rows, index + 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
