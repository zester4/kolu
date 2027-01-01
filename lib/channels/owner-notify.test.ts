import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { postNoticeParts } from "@/lib/channels/owner-notify";
import { splitTelegramHtml, telegramHtml } from "@/lib/channels/telegram-html";
import { noticeParts } from "@/lib/owner/notice-rules";

const CYCLE4 =
  "Cycle 4 of SelitHub: customer win-back plan: Draft ready.\n\nSubject: We miss you\n\nHi there,\n\n[PRICING — owner to confirm before sending]\n\nThanks";

describe("owner notice delivery", () => {
  it("delivers the cycle-4 draft with its placeholder intact", async () => {
    const posted: string[] = [];
    const ok = await postNoticeParts({
      parts: noticeParts(CYCLE4),
      post: (text) => {
        posted.push(text);
        return Promise.resolve();
      },
    });
    assert.equal(ok, true);
    assert.equal(posted.join("\n"), CYCLE4);
    assert.match(
      posted.join("\n"),
      /\[PRICING — owner to confirm before sending\]/
    );
    assert.doesNotMatch(posted.join("\n"), /\[blocked\]/);
  });

  it("returns false when a later part fails, without claiming success", async () => {
    const posted: string[] = [];
    const parts = ["first part", "second part", "third part"];
    const ok = await postNoticeParts({
      parts,
      post: (text) => {
        posted.push(text);
        if (text === "second part") {
          return Promise.reject(new Error("channel down"));
        }
        return Promise.resolve();
      },
    });
    assert.equal(ok, false);
    assert.deepEqual(posted.slice(0, 1), ["first part"]);
    assert.equal(posted.filter((part) => part === "first part").length, 1);
  });

  it("retries a failed part without sending earlier parts again", async () => {
    const posted: string[] = [];
    let failOnce = true;
    const ok = await postNoticeParts({
      parts: ["one", "two"],
      post: (text) => {
        posted.push(text);
        if (text === "two" && failOnce) {
          failOnce = false;
          return Promise.reject(new Error("temporary"));
        }
        return Promise.resolve();
      },
    });
    assert.equal(ok, true);
    assert.deepEqual(
      posted.filter((part) => part === "one"),
      ["one"]
    );
    assert.equal(posted.filter((part) => part === "two").length, 2);
  });

  it("keeps Telegram HTML tags whole after a long notice is split", () => {
    const markdown = `**Win-back draft**\n\n${"word ".repeat(900)}\n\n[PRICING — owner to confirm before sending]`;
    const parts = noticeParts(markdown);
    assert.ok(parts.length > 1);
    for (const part of parts) {
      const html = telegramHtml(part);
      for (const piece of splitTelegramHtml(html)) {
        const opens =
          piece.match(/<(b|i|s|code|pre|blockquote|a)(?:\s[^>]*)?>/gi) ?? [];
        const closes = piece.match(/<\/(b|i|s|code|pre|blockquote|a)>/gi) ?? [];
        assert.equal(opens.length, closes.length);
        assert.doesNotMatch(piece, /<[^>]*$/);
      }
      assert.match(html + telegramHtml(parts.join("\n")), /PRICING/);
    }
    assert.equal(
      parts.some((part) =>
        part.includes("[PRICING — owner to confirm before sending]")
      ),
      true
    );
  });
});
