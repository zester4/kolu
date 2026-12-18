import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sourcedHint, sourcedTitle } from "@/lib/dashboard/provenance";

describe("sourcedHint", () => {
  it("leaves the hint alone without a source", () => {
    assert.equal(sourcedHint("Placed by Yed", undefined), "Placed by Yed");
    assert.equal(sourcedHint(undefined, "  "), undefined);
  });

  it("adds the source after an existing hint", () => {
    assert.equal(sourcedHint("Open deals", "HubSpot"), "Open deals · HubSpot");
  });

  it("says where the figure came from when there is no hint", () => {
    assert.equal(
      sourcedHint(undefined, "HubSpot, 18 Dec"),
      "Source: HubSpot, 18 Dec"
    );
  });
});

describe("sourcedTitle", () => {
  it("adds the source and keeps the title within its limit", () => {
    assert.equal(sourcedTitle("Leads", "Apollo"), "Leads · Apollo");
    assert.equal(sourcedTitle("x".repeat(90), "Apollo").length, 80);
  });
});
