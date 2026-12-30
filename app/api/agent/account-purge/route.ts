import { purgeDueAccounts } from "@/lib/account/purge";
import { verifyQStashAppRouter } from "@/lib/qstash/verify";

export const maxDuration = 300;

async function handler(request: Request) {
  const dryRun = new URL(request.url).searchParams.get("dryRun") === "1";
  const results = await purgeDueAccounts({ dryRun });
  return Response.json({ dryRun, purged: results.length, results });
}

export const POST = verifyQStashAppRouter(handler);
