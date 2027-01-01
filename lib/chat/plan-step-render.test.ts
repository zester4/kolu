import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PlanStepRow } from "@/components/workbook/plan-step-row";

describe("plan step row rendering", () => {
  it("renders a filled check and strikethrough when a step is done", () => {
    const html = renderToStaticMarkup(
      createElement(PlanStepRow, {
        archived: false,
        onStatus: () => undefined,
        status: "done",
        title: "Research five competitors",
      })
    );
    assert.match(html, /line-through/);
    assert.match(html, /Research five competitors/);
    assert.match(html, /aria-label="Done"/);
    assert.match(html, /Status for Research five competitors/);
  });

  it("keeps a pending step unmarked", () => {
    const html = renderToStaticMarkup(
      createElement(PlanStepRow, {
        archived: false,
        onStatus: () => undefined,
        status: "pending",
        title: "Find starting prices",
      })
    );
    assert.equal(html.includes("line-through"), false);
    assert.match(html, /aria-label="Pending"/);
  });
});
