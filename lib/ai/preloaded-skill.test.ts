import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { preloadedSkillSlugFromInstructions } from "./preloaded-skill";

describe("preloaded skill slug", () => {
  it("reads the same slug the chat tools regex used", () => {
    assert.equal(
      preloadedSkillSlugFromInstructions(
        "You are Yed.\n\n## Pre-loaded skill: gmail\n\nSend mail."
      ),
      "gmail"
    );
    assert.equal(preloadedSkillSlugFromInstructions("no skill here"), null);
  });
});
