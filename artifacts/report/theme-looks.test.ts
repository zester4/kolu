import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { REPORT_THEMES, reportStylesheet } from "@/artifacts/report/theme";

const REQUIRED_CLASSES = [
  ".rpt-h1",
  ".rpt-h2",
  ".rpt-h3",
  ".rpt-p",
  ".rpt-list",
  ".rpt-quote",
  ".rpt-table-wrap",
  ".rpt-table",
  ".rpt-th",
  ".rpt-td",
  ".rpt-code",
  ".rpt-figure",
  ".rpt-line",
  ".rpt-toc",
];

describe("report looks", () => {
  it("has the new looks: ember, ink and plain", () => {
    assert.ok(REPORT_THEMES.ember);
    assert.ok(REPORT_THEMES.ink);
    assert.ok(REPORT_THEMES.plain);
  });

  it("numbers sections in every look except plain", () => {
    for (const [name, theme] of Object.entries(REPORT_THEMES)) {
      assert.equal(theme.numbered, name !== "plain", name);
    }
  });

  it("styles every class the renderer uses", () => {
    const css = reportStylesheet(REPORT_THEMES.navy, ".report-root");
    for (const className of REQUIRED_CLASSES) {
      assert.ok(css.includes(`.report-root ${className}`), className);
    }
  });

  it("numbers headings only when the look is numbered", () => {
    const plain = reportStylesheet(REPORT_THEMES.plain, ".report-root");
    const navy = reportStylesheet(REPORT_THEMES.navy, ".report-root");
    assert.equal(plain.includes("counter(section"), false);
    assert.equal(navy.includes("counter(section"), true);
  });

  it("scopes every rule to its root, so the stylesheet cannot leak into the app", () => {
    const css = reportStylesheet(REPORT_THEMES.teal, ".report-root");
    const selectors = css
      .split("\n")
      .filter((line) => line.includes("{") && !line.trim().startsWith("@"))
      .filter((line) => !line.trim().startsWith("}"));
    for (const line of selectors) {
      assert.match(line.trim(), /^\.report-root/, line);
    }
  });

  it("takes its text colour from the app, so dark mode stays readable", () => {
    const css = reportStylesheet(REPORT_THEMES.navy, ".report-root");
    assert.ok(css.includes("--rpt-text: var(--foreground,"));
    assert.ok(css.includes("color: var(--rpt-text)"));
  });

  it("uses no fixed text colour for body text", () => {
    const css = reportStylesheet(REPORT_THEMES.ember, ".report-root");
    const bodyRules = css
      .split("\n")
      .filter((line) =>
        /(\.rpt-p|\.rpt-h[123]|\.rpt-td|\.rpt-th)\b/.test(line)
      );
    for (const line of bodyRules) {
      assert.equal(/color: #/.test(line), false, line);
    }
  });

  it("stripes table rows and highlights the row under the pointer", () => {
    const css = reportStylesheet(REPORT_THEMES.teal, ".report-root");
    assert.ok(css.includes("nth-child(even)"));
    assert.ok(css.includes("tbody tr:hover"));
  });
});
