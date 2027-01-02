import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DISCORD_HTML_MIME,
  DISCORD_PPTX_MIME,
  DISCORD_TEXT_PART_CHARS,
  discordOutboundAttachment,
  discordTextFromPostable,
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

  it("keeps a fenced code block intact when it fits in one part", () => {
    const fence = "```ts\nconst total = 1;\n```";
    const text = `${"word ".repeat(200)}\n${fence}\n${"tail ".repeat(200)}`;
    const parts = splitDiscordText(text);
    assert.ok(parts.some((part) => part.includes(fence)));
    for (const part of parts) {
      const opens = part.split("```").length - 1;
      assert.equal(opens % 2, 0, "each part closes its fences");
    }
  });

  it("reopens a fence that is longer than one Discord message", () => {
    const body = Array.from({ length: 400 }, (_, i) => `line${i}`).join("\n");
    const parts = splitDiscordText(`\`\`\`txt\n${body}\n\`\`\``);
    assert.ok(parts.length > 1);
    for (const part of parts) {
      assert.ok(part.startsWith("```txt\n"));
      assert.ok(part.endsWith("\n```"));
      assert.ok(part.length <= DISCORD_TEXT_PART_CHARS);
    }
    assert.match(parts.join("\n"), /line0/);
    assert.match(parts.join("\n"), /line399/);
  });
});

describe("discordOutboundAttachment", () => {
  it("sends PowerPoint and HTML as Discord file attachments", () => {
    assert.deepEqual(
      discordOutboundAttachment({
        filename: "q4-deck.pptx",
        mimeType: DISCORD_PPTX_MIME,
      }),
      { filename: "q4-deck.pptx", mimeType: DISCORD_PPTX_MIME }
    );
    assert.deepEqual(
      discordOutboundAttachment({
        filename: "landing",
        mimeType: "text/html;charset=utf-8",
      }),
      { filename: "landing.html", mimeType: DISCORD_HTML_MIME }
    );
  });
});

describe("discordTextFromPostable", () => {
  it("reads markdown bodies used by durable channel delivery", () => {
    assert.equal(
      discordTextFromPostable({ markdown: "Hello from Yed." }),
      "Hello from Yed."
    );
    assert.equal(discordTextFromPostable({ card: {}, markdown: "x" }), null);
  });
});
