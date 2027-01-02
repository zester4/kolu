import { verifyQStashAppRouter } from "@/lib/qstash/verify";
import { recoverStaleRecipeRuns } from "@/lib/recipes/dispatch";

// Primary-origin recover. Railway's watchdog wakes this route so
// start(durableRecipeRun) stays on Vercel Workflow.
export const maxDuration = 60;

async function handler() {
  const result = await recoverStaleRecipeRuns();
  return Response.json(result);
}

export const POST = verifyQStashAppRouter(handler);
