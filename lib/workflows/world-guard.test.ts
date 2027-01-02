import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  assertDurableWorkflowWorld,
  isLocalWorkflowDev,
  workflowRunsOnThisHost,
} from "./world-guard";

describe("workflow world guard", () => {
  it("lets Vercel and local development run workflows", () => {
    assert.equal(workflowRunsOnThisHost({ VERCEL: "1" }), true);
    assert.equal(
      workflowRunsOnThisHost({ VERCEL_DEPLOYMENT_ID: "dpl_123" }),
      true
    );
    assert.equal(isLocalWorkflowDev({ NODE_ENV: "development" }), true);
    assert.doesNotThrow(() =>
      assertDurableWorkflowWorld("start", { NODE_ENV: "test" })
    );
  });

  it("refuses Local World use on Railway", () => {
    assert.equal(
      workflowRunsOnThisHost({
        NODE_ENV: "production",
        RAILWAY_ENVIRONMENT: "production",
      }),
      false
    );
    assert.throws(
      () =>
        assertDurableWorkflowWorld("start", {
          NODE_ENV: "production",
          RAILWAY_PUBLIC_DOMAIN: "yed-worker.up.railway.app",
        }),
      /Railway runs QStash and Upstash only/
    );
  });

  it("refuses a production host that is not Vercel", () => {
    assert.equal(workflowRunsOnThisHost({ NODE_ENV: "production" }), false);
  });
});
