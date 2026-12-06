import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { appsPrompt } from "@/lib/ai/prompts";

describe("appsPrompt", () => {
  it("lists the connected apps so no search is needed to answer", () => {
    assert.match(
      appsPrompt(["gmail", "slack"]),
      /Apps connected for this person: gmail, slack\./
    );
  });

  it("says when no apps are connected", () => {
    assert.match(appsPrompt([]), /No apps are connected for this person yet\./);
  });
});
