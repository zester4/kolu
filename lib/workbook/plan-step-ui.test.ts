import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  finishedPlanStepCount,
  planStepProgressPercent,
  planStepShowsFilledCheck,
  planStepTitleClass,
} from "@/lib/workbook/plan-step-ui";

describe("plan step presentation", () => {
  it("strikes through a done step and keeps the progress count in sync", () => {
    assert.match(planStepTitleClass("done"), /line-through/);
    assert.match(planStepTitleClass("done"), /text-muted-foreground/);
    assert.equal(planStepTitleClass("pending").includes("line-through"), false);
    assert.equal(planStepShowsFilledCheck("done"), true);
    assert.equal(planStepShowsFilledCheck("in_progress"), false);
    assert.equal(
      finishedPlanStepCount([
        { status: "done" },
        { status: "skipped" },
        { status: "pending" },
      ]),
      2
    );
    assert.equal(
      planStepProgressPercent([
        { status: "done" },
        { status: "pending" },
        { status: "pending" },
        { status: "pending" },
      ]),
      25
    );
  });
});
