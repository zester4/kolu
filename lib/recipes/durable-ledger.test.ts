import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

describe("recipe durable ledger", () => {
  it("runs recipe tools as WorkflowAgent steps with a retry-stable key", () => {
    const turn = readFileSync(
      join(process.cwd(), "lib/workflows/recipe-turn.ts"),
      "utf8"
    );
    const steps = readFileSync(
      join(process.cwd(), "lib/workflows/recipe-tool-steps.ts"),
      "utf8"
    );
    assert.match(turn, /WorkflowAgent/);
    assert.match(turn, /runRecipeToolStep/);
    assert.match(steps, /recipeToolLedgerId/);
    assert.match(steps, /runToolOnce/);
    assert.doesNotMatch(turn, /maxRetries = 2/);
  });
});
