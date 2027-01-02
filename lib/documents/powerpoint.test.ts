import assert from "node:assert/strict";
import { describe, it } from "node:test";
import JSZip from "jszip";
import { type PresentationModel, renderPptx } from "@/lib/documents/powerpoint";

const deck = (): PresentationModel => ({
  accent: "#1e3a5f",
  companyName: "Northwind",
  slides: [
    { layout: "title", subtitle: "Q4 review", title: "Quarterly review" },
    {
      bullets: ["Revenue held", "Churn fell"],
      layout: "bullets",
      notes: "Pause after churn.",
      title: "Highlights",
    },
    {
      chart: "column",
      layout: "chart",
      points: [
        { label: "Oct", value: 12 },
        { label: "Nov", value: 18 },
      ],
      title: "Calls",
    },
    {
      chart: "pie",
      layout: "chart",
      points: [
        { label: "Won", value: 7 },
        { label: "Lost", value: 3 },
      ],
      title: "Outcomes",
    },
    { layout: "closing", title: "Thank you" },
  ],
  title: "Quarterly review",
});

describe("renderPptx", () => {
  it("writes a pptx zip with slides, notes and native charts", async () => {
    const buffer = await renderPptx(deck());
    assert.equal(buffer.subarray(0, 2).toString(), "PK");
    const zip = await JSZip.loadAsync(buffer);
    const names = Object.keys(zip.files);
    assert.ok(names.includes("ppt/slides/slide1.xml"));
    assert.ok(names.includes("ppt/slides/slide2.xml"));
    const slide2 = await zip.file("ppt/slides/slide2.xml")?.async("string");
    assert.ok(slide2?.includes("Highlights"));
    const notes = names.filter((name) =>
      /^ppt\/notesSlides\/notesSlide\d+\.xml$/.test(name)
    );
    assert.ok(notes.length > 0);
    const notesXml = (
      await Promise.all(
        notes.map((name) => zip.file(name)?.async("string") ?? "")
      )
    ).join("\n");
    assert.ok(notesXml.includes("Pause after churn."));
    assert.ok(names.some((name) => name.startsWith("ppt/charts/chart")));
    const chart = await zip.file("ppt/charts/chart1.xml")?.async("string");
    assert.ok(chart?.includes("barChart") || chart?.includes("c:barChart"));
  });
});
