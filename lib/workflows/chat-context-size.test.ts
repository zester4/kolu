import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

describe("durable chat step inputs", () => {
  it("passes the preloaded skill slug instead of the full prompt in context", () => {
    const route = readFileSync(
      join(process.cwd(), "app/(chat)/api/chat/route.ts"),
      "utf8"
    );
    const channel = readFileSync(
      join(process.cwd(), "lib/channels/durable-turn.ts"),
      "utf8"
    );
    assert.match(route, /preloadedSkillSlugFromInstructions/);
    assert.doesNotMatch(route, /durableContext\.instructions = instructions/);
    assert.match(channel, /preloadedSkillSlug/);
    assert.doesNotMatch(
      channel,
      /instructions: input.instructions,\n {4}modelId/
    );
  });
});
