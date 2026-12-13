import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cellAlignment } from "@/artifacts/report/align";
import {
  applySuggestion,
  openSuggestions,
  type ReportSuggestion,
} from "@/artifacts/report/suggestions";

const item = (id: string, isResolved: boolean): ReportSuggestion => ({
  description: null,
  id,
  isResolved,
  originalText: "a",
  suggestedText: "b",
});

describe("openSuggestions", () => {
  it("keeps only the suggestions not yet decided", () => {
    const open = openSuggestions([
      item("1", false),
      item("2", true),
      item("3", false),
    ]);
    assert.deepEqual(
      open.map((s) => s.id),
      ["1", "3"]
    );
  });
});

describe("applySuggestion", () => {
  it("replaces the passage in place and leaves the rest of the report alone", () => {
    const result = applySuggestion(
      "# T\n\nThe data is clear.\n\nMore.",
      "The data is clear.",
      "The data is clear and complete."
    );
    assert.equal(result.applied, true);
    assert.equal(
      result.content,
      "# T\n\nThe data is clear and complete.\n\nMore."
    );
  });

  it("does nothing when the passage has changed since the suggestion was made", () => {
    const result = applySuggestion(
      "Something else.",
      "The data is clear.",
      "x"
    );
    assert.deepEqual(result, { applied: false, content: "Something else." });
  });

  it("does nothing for an empty original passage", () => {
    assert.equal(applySuggestion("Text", "  ", "x").applied, false);
  });

  it("replaces only the first occurrence", () => {
    assert.equal(
      applySuggestion("cat and cat", "cat", "dog").content,
      "dog and cat"
    );
  });
});

describe("cellAlignment", () => {
  it("accepts the three alignments the Markdown separator row sets", () => {
    assert.equal(cellAlignment("left"), "left");
    assert.equal(cellAlignment("center"), "center");
    assert.equal(cellAlignment("right"), "right");
  });

  it("gives nothing for no alignment or an unknown value", () => {
    assert.equal(cellAlignment(undefined), null);
    assert.equal(cellAlignment("justify"), null);
  });
});
