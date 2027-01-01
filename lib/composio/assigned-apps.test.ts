import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { toolAllowedForAssignedApps } from "./assigned-apps";

describe("assigned meeting apps", () => {
  it("lets a Gmail send run when Gmail is assigned", () => {
    const result = toolAllowedForAssignedApps({
      appSlugs: ["gmail", "google-calendar"],
      name: "COMPOSIO_MULTI_EXECUTE_TOOL",
      payload: {
        tools: [{ tool_slug: "GMAIL_SEND_EMAIL" }],
      },
    });
    assert.equal(result.allow, true);
  });

  it("blocks a tool from an app that is not assigned", () => {
    const result = toolAllowedForAssignedApps({
      appSlugs: ["gmail"],
      name: "COMPOSIO_MULTI_EXECUTE_TOOL",
      payload: {
        tools: [{ tool_slug: "SLACK_SEND_MESSAGE" }],
      },
    });
    assert.equal(result.allow, false);
    assert.match(result.reason, /not from an app assigned/);
  });

  it("lets meeting chat run without an assigned app", () => {
    const result = toolAllowedForAssignedApps({
      appSlugs: ["gmail"],
      name: "send_meeting_chat",
      payload: { message: "The policy is in the chat." },
    });
    assert.equal(result.allow, true);
  });
});
