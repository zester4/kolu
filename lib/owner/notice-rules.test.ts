import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  approvalReminderNoticeKey,
  checkInNoticeKey,
  followupDigestNoticeKey,
  followupReplyNoticeKey,
  noticeDedupeKey,
  noticeParts,
  noticeText,
  OWNER_NOTICE_MAX_CHARS,
  OWNER_NOTICE_PART_CHARS,
  OWNER_NOTICES_PER_HOUR,
  weeklyNoticeKey,
  withinNoticeLimit,
} from "@/lib/owner/notice-rules";

describe("withinNoticeLimit", () => {
  it("allows notices until the hourly limit", () => {
    assert.equal(withinNoticeLimit(OWNER_NOTICES_PER_HOUR - 1), true);
    assert.equal(withinNoticeLimit(OWNER_NOTICES_PER_HOUR), false);
  });
});

describe("noticeText", () => {
  it("trims the text and keeps all of it", () => {
    assert.equal(noticeText("  hello  "), "hello");
    const long = "a".repeat(OWNER_NOTICE_PART_CHARS + 50);
    assert.equal(noticeText(long), long);
  });

  it("refuses an empty notice", () => {
    assert.throws(() => noticeText("   "));
  });
});

describe("notice dedupe keys", () => {
  it("builds one key per check-in slot and week", () => {
    const slot = new Date("2026-12-16T12:30:00.000Z");
    assert.equal(checkInNoticeKey(slot), "check-in:2026-12-16T12:30:00.000Z");
    assert.equal(weeklyNoticeKey("2026-W51"), "weekly:2026-W51");
  });

  it("builds one key per follow-up digest, reply, and approval reminder", () => {
    assert.equal(
      followupDigestNoticeKey("meeting:abc"),
      "followup-digest:meeting:abc"
    );
    assert.equal(
      followupReplyNoticeKey({
        contactId: "c1",
        followupKeys: ["meeting:b", "meeting:a"],
      }),
      "followup-reply:c1:meeting:a,meeting:b"
    );
    assert.equal(approvalReminderNoticeKey("appr-1"), "approval-remind:appr-1");
  });

  it("refuses an empty dedupe key", () => {
    assert.throws(() => noticeDedupeKey("   "));
  });
});

describe("noticeText keeps drafts whole", () => {
  it("delivers a draft with a bracketed placeholder intact", () => {
    const draft =
      "Subject: Win-back offer\n\nHi there,\n\n[PRICING — owner to confirm before sending]\n\nThanks";
    assert.equal(noticeText(draft), draft);
  });

  it("splits a long notice into parts at word boundaries, with nothing lost", () => {
    const words = Array.from({ length: 2000 }, (_, i) => `word${i}`).join(" ");
    const parts = noticeParts(words);
    assert.ok(parts.length > 1);
    for (const part of parts) {
      assert.ok(part.length <= OWNER_NOTICE_PART_CHARS);
      for (const token of part.split(" ")) {
        assert.match(token, /^word\d+$/, "no word is cut");
      }
    }
    assert.equal(parts.join(" ").split(" ").length, 2000);
  });

  it("keeps a bracketed placeholder whole across a split", () => {
    const placeholder = "[PRICING — owner to confirm before sending]";
    const draft = `${"x ".repeat(OWNER_NOTICE_PART_CHARS / 2 - 5)}${placeholder} after`;
    const parts = noticeParts(draft);
    assert.ok(parts.length >= 2);
    assert.equal(
      parts.some((part) => part.includes(placeholder)),
      true,
      "the placeholder is in one part"
    );
    assert.equal(
      parts.join(" ").replace(/\s+/g, " "),
      draft.replace(/\s+/g, " ")
    );
  });

  it("splits a draft at paragraph breaks and keeps its order", () => {
    const paragraphs = Array.from(
      { length: 30 },
      (_, i) => `Paragraph ${i} ${"y".repeat(200)}`
    ).join("\n\n");
    const parts = noticeParts(paragraphs);
    assert.ok(parts.length > 1);
    assert.equal(parts[0].startsWith("Paragraph 0 "), true);
    assert.equal(parts.at(-1)?.endsWith("y"), true);
    // Every part starts at a paragraph and ends with its last word: no paragraph is cut.
    for (const part of parts) {
      for (const paragraph of part.split("\n\n")) {
        assert.match(paragraph, /^Paragraph \d+ y+$/);
      }
    }
    assert.equal(parts.join("\n").match(/Paragraph \d+/g)?.length, 30);
  });

  it("returns a short notice as one part", () => {
    assert.deepEqual(noticeParts("  short  "), ["short"]);
  });

  it("stays under Telegram's 4,096-character limit", () => {
    assert.ok(OWNER_NOTICE_MAX_CHARS < 4096);
  });

  it("hard-splits a single word longer than a part instead of dropping it", () => {
    const word = "x".repeat(OWNER_NOTICE_PART_CHARS + 25);
    const parts = noticeParts(word);
    assert.ok(parts.length >= 2);
    assert.equal(parts.join(""), word);
    for (const part of parts) {
      assert.ok(part.length <= OWNER_NOTICE_PART_CHARS);
    }
  });
});
