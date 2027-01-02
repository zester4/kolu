import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DISCORD_TEXT_PART_CHARS,
  splitDiscordText,
} from "@/lib/channels/discord-send";

describe("splitDiscordText", () => {
  it("keeps a short reply as one message", () => {
    assert.deepEqual(splitDiscordText("  Done, the invoice is sent.  "), [
      "Done, the invoice is sent.",
    ]);
  });

  it("splits a long reply so no message passes Discord's limit", () => {
    const text = Array.from({ length: 800 }, (_, i) => `word${i}`).join(" ");
    const parts = splitDiscordText(text);
    assert.ok(parts.length > 1);
    for (const part of parts) {
      assert.ok(part.length <= DISCORD_TEXT_PART_CHARS);
      for (const token of part.split(" ")) {
        assert.match(token, /^word\d+$/, "no word is cut");
      }
    }
    assert.equal(parts.join(" ").split(" ").length, 800);
  });

  it("never splits a bracketed placeholder", () => {
    const placeholder = "[PRICING — confirm before sending]";
    const text = `${"x ".repeat(DISCORD_TEXT_PART_CHARS / 2 - 5)}${placeholder} after`;
    const parts = splitDiscordText(text);
    assert.ok(parts.some((part) => part.includes(placeholder)));
  });
});
