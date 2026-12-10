import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { plainText } from "./plain-text";

describe("plainText", () => {
  it("removes bold, italic and code marks but keeps the words", () => {
    assert.equal(
      plainText("Your repo is **zester4** and *active*."),
      "Your repo is zester4 and active."
    );
    assert.equal(plainText("Run `pnpm test` now"), "Run pnpm test now");
    assert.equal(plainText("__bold__ text"), "bold text");
  });

  it("turns list stars into dashes and drops heading marks", () => {
    assert.equal(
      plainText("## Today\n* first\n* second"),
      "Today\n- first\n- second"
    );
  });

  it("keeps links readable", () => {
    assert.equal(
      plainText("See [the page](https://example.com)."),
      "See the page (https://example.com)."
    );
  });

  it("leaves plain sentences alone", () => {
    assert.equal(plainText("Nothing is due today."), "Nothing is due today.");
  });
});
