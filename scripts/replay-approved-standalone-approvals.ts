// Thin wrapper around the automatic heal sweep. Production recovers stuck
// approved rows from the hourly watchdog and once on boot. This script is
// only for a local check.
//
//   pnpm exec tsx --conditions=react-server scripts/replay-approved-standalone-approvals.ts

import { healApprovedApprovals } from "../lib/approvals/heal";

async function main() {
  if (!process.env.POSTGRES_URL) {
    throw new Error("POSTGRES_URL is required.");
  }
  const result = await healApprovedApprovals();
  console.log(
    `Healed ${result.healed} approval(s); skipped ${result.skipped}.`
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
