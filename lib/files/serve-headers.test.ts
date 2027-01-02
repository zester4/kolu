import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { storedFileHeaders } from "@/lib/files/serve-headers";

describe("storedFileHeaders", () => {
  it("serves HTML as a download with nosniff", () => {
    const headers = storedFileHeaders({
      cacheControl: "private, max-age=3600",
      contentType: "text/html",
      fileName: "report.html",
    });
    assert.equal(
      headers["Content-Disposition"],
      'attachment; filename="report.html"'
    );
    assert.equal(headers["X-Content-Type-Options"], "nosniff");
    assert.equal(headers["Content-Type"], "text/html");
    assert.match(headers["Content-Security-Policy"] ?? "", /sandbox/);
  });

  it("leaves a PDF inline, still with nosniff", () => {
    const headers = storedFileHeaders({
      cacheControl: "private, max-age=3600",
      contentType: "application/pdf",
      fileName: "report.pdf",
    });
    assert.equal(headers["Content-Disposition"], undefined);
    assert.equal(headers["X-Content-Type-Options"], "nosniff");
  });
});
