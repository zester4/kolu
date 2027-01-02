import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

describe("mission watchdog sweeps", () => {
  it("isolates each sweep and logs its name", () => {
    const source = readFileSync(
      join(process.cwd(), "app/api/missions/watchdog/route.ts"),
      "utf8"
    );
    assert.match(source, /runSweep\("missions"/);
    assert.match(source, /runSweep\("events"/);
    assert.match(source, /runSweep\("followups"/);
    assert.match(source, /runSweep\("recipes"/);
    assert.match(source, /recoverStaleRecipeRunsOnWorkflowHost/);
    assert.match(source, /\[watchdog\] sweep failed/);
  });

  it("hands stale recipe recovery to Vercel instead of starting Workflow on Railway", () => {
    const dispatch = readFileSync(
      join(process.cwd(), "lib/recipes/dispatch.ts"),
      "utf8"
    );
    assert.match(dispatch, /wakeRecipeRecovery/);
    assert.match(dispatch, /workflowRunsOnThisHost/);
  });
});
