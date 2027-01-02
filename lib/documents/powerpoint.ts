import PptxGenJS from "pptxgenjs";
import { loadImage } from "@/lib/documents/pdf-engine";

// Writes a polished 16:9 PowerPoint deck. Charts are native and stay editable.
// Pure apart from the pictures it loads.

export const SLIDE_LAYOUTS = [
  "title",
  "section",
  "bullets",
  "two-column",
  "table",
  "chart",
  "image",
  "quote",
  "stats",
  "closing",
] as const;

export type SlideLayout = (typeof SLIDE_LAYOUTS)[number];

export type PresentationChartKind = "bar" | "column" | "line" | "pie";

export type PresentationSlide = {
  attribution?: string;
  bullets?: string[];
  chart?: PresentationChartKind;
  columns?: string[];
  image?: string;
  layout: SlideLayout;
  left?: string[];
  notes?: string;
  points?: { label: string; value: number }[];
  quote?: string;
  right?: string[];
  rows?: string[][];
  stats?: { label: string; value: string }[];
  subtitle?: string;
  title?: string;
};

export type PresentationModel = {
  accent: string;
  companyName?: string;
  logo?: string;
  slides: PresentationSlide[];
  theme?: "light" | "dark";
  title: string;
};

const WIDE = { h: 7.5, w: 13.333 };

function hex(colour: string): string {
  return colour.replace("#", "").toUpperCase();
}

function palette(model: PresentationModel) {
  const dark = model.theme === "dark";
  return {
    accent: hex(model.accent),
    bg: dark ? "111827" : "FFFFFF",
    card: dark ? "1F2937" : "F8FAFC",
    ink: dark ? "F9FAFB" : "111827",
    muted: dark ? "D1D5DB" : "4B5563",
    onAccent: "FFFFFF",
  };
}

async function logoData(
  logo: string | undefined
): Promise<{ data: string } | null> {
  if (!logo) {
    return null;
  }
  const loaded = await loadImage(logo, "logo");
  const preview =
    loaded.kind === "svg" ? (loaded.png ?? loaded.bytes) : loaded.bytes;
  const mime = loaded.kind === "jpeg" ? "image/jpeg" : "image/png";
  return { data: `${mime};base64,${Buffer.from(preview).toString("base64")}` };
}

function addChrome(
  slide: PptxGenJS.Slide,
  colours: ReturnType<typeof palette>,
  footer: string,
  page: number,
  total: number
) {
  slide.addShape("rect", {
    fill: { color: colours.accent },
    h: 0.08,
    w: WIDE.w,
    x: 0,
    y: 0,
  });
  slide.addText(footer, {
    color: colours.muted,
    fontFace: "Calibri",
    fontSize: 10,
    h: 0.28,
    w: 9.5,
    x: 0.5,
    y: 7.12,
  });
  slide.addText(`${page} / ${total}`, {
    align: "right",
    color: colours.muted,
    fontFace: "Calibri",
    fontSize: 10,
    h: 0.28,
    w: 2.4,
    x: 10.4,
    y: 7.12,
  });
}

function addNotes(slide: PptxGenJS.Slide, notes: string | undefined) {
  if (notes?.trim()) {
    slide.addNotes(notes.trim());
  }
}

function chartType(
  pptx: PptxGenJS,
  kind: PresentationChartKind
): PptxGenJS.CHART_NAME {
  if (kind === "line") {
    return pptx.ChartType.line;
  }
  if (kind === "pie") {
    return pptx.ChartType.pie;
  }
  return pptx.ChartType.bar;
}

export function validatePresentation(model: PresentationModel): string[] {
  const errors: string[] = [];
  if (!model.title.trim()) {
    errors.push("The presentation needs a title.");
  }
  if (!/^#[0-9a-fA-F]{6}$/.test(model.accent)) {
    errors.push("The accent colour must be a hex colour such as #1e3a5f.");
  }
  if (model.slides.length === 0) {
    errors.push("The presentation has no slides.");
  }
  if (model.slides.length > 40) {
    errors.push("The presentation has more than 40 slides.");
  }
  for (const [index, slide] of model.slides.entries()) {
    const where = `Slide ${index + 1}`;
    if (!SLIDE_LAYOUTS.includes(slide.layout)) {
      errors.push(`${where}: unknown layout.`);
    }
    if (
      slide.layout === "chart" &&
      (!slide.points || slide.points.length === 0)
    ) {
      errors.push(`${where}: a chart slide needs points.`);
    }
    if (
      slide.layout === "table" &&
      (!slide.columns?.length || !slide.rows?.length)
    ) {
      errors.push(`${where}: a table slide needs columns and rows.`);
    }
    if (slide.layout === "image" && !slide.image) {
      errors.push(`${where}: an image slide needs an image.`);
    }
  }
  return errors;
}

export async function renderPptx(model: PresentationModel): Promise<Buffer> {
  const errors = validatePresentation(model);
  if (errors.length > 0) {
    throw new Error(errors.join(" "));
  }
  const pptx = new PptxGenJS();
  pptx.defineLayout({ height: WIDE.h, name: "WIDE_16x9", width: WIDE.w });
  pptx.layout = "WIDE_16x9";
  pptx.author = "Yed";
  pptx.title = model.title;
  pptx.subject = model.companyName ?? model.title;
  const colours = palette(model);
  const logo = await logoData(model.logo);
  const pictures = await Promise.all(
    model.slides.map((slide) =>
      slide.layout === "image" && slide.image
        ? logoData(slide.image)
        : Promise.resolve(null)
    )
  );
  const footer = model.companyName?.trim() || model.title;
  const total = model.slides.length;

  for (const [index, spec] of model.slides.entries()) {
    const slide = pptx.addSlide();
    slide.background = { color: colours.bg };
    addChrome(slide, colours, footer, index + 1, total);
    addNotes(slide, spec.notes);
    if (logo && (spec.layout === "title" || spec.layout === "closing")) {
      slide.addImage({ data: logo.data, h: 0.55, w: 1.4, x: 0.5, y: 0.28 });
    }

    if (spec.layout === "title" || spec.layout === "closing") {
      slide.addText(spec.title || model.title, {
        color: colours.ink,
        fontFace: "Calibri",
        fontSize: 36,
        h: 1.6,
        w: 12.2,
        x: 0.55,
        y: 2.3,
      });
      if (spec.subtitle || model.companyName) {
        slide.addText(spec.subtitle || model.companyName || "", {
          color: colours.muted,
          fontFace: "Calibri",
          fontSize: 18,
          h: 0.5,
          w: 12.2,
          x: 0.55,
          y: 4.05,
        });
      }
    } else if (spec.layout === "section") {
      slide.background = { color: colours.accent };
      slide.addText(spec.title || "", {
        color: colours.onAccent,
        fontFace: "Calibri",
        fontSize: 32,
        h: 1.4,
        w: 12.2,
        x: 0.55,
        y: 2.8,
      });
    } else if (spec.layout === "quote") {
      slide.addText(`“${spec.quote || spec.title || ""}”`, {
        color: colours.ink,
        fontFace: "Calibri",
        fontSize: 26,
        h: 3.2,
        italic: true,
        w: 11.6,
        x: 0.85,
        y: 1.8,
      });
      if (spec.attribution) {
        slide.addText(spec.attribution, {
          color: colours.muted,
          fontFace: "Calibri",
          fontSize: 16,
          h: 0.4,
          w: 11.6,
          x: 0.85,
          y: 5.2,
        });
      }
    } else {
      slide.addText(spec.title || model.title, {
        color: colours.ink,
        fontFace: "Calibri",
        fontSize: 24,
        h: 0.55,
        w: 12.2,
        x: 0.5,
        y: 0.28,
      });
    }

    if (spec.layout === "bullets") {
      for (const [bulletIndex, item] of (spec.bullets ?? []).entries()) {
        slide.addShape("ellipse", {
          fill: { color: colours.accent },
          h: 0.12,
          w: 0.12,
          x: 0.55,
          y: 1.18 + bulletIndex * 0.48,
        });
        slide.addText(item, {
          color: colours.ink,
          fontFace: "Calibri",
          fontSize: 18,
          h: 0.42,
          w: 11.8,
          x: 0.85,
          y: 1.05 + bulletIndex * 0.48,
        });
      }
    }

    if (spec.layout === "two-column") {
      slide.addShape("rect", {
        fill: { color: colours.card },
        h: 5.4,
        w: 5.9,
        x: 0.5,
        y: 1.05,
      });
      slide.addShape("rect", {
        fill: { color: colours.card },
        h: 5.4,
        w: 5.9,
        x: 6.9,
        y: 1.05,
      });
      slide.addText((spec.left ?? []).join("\n"), {
        color: colours.ink,
        fontFace: "Calibri",
        fontSize: 16,
        h: 5.1,
        valign: "top",
        w: 5.5,
        x: 0.7,
        y: 1.2,
      });
      slide.addText((spec.right ?? []).join("\n"), {
        color: colours.ink,
        fontFace: "Calibri",
        fontSize: 16,
        h: 5.1,
        valign: "top",
        w: 5.5,
        x: 7.1,
        y: 1.2,
      });
    }

    if (spec.layout === "table") {
      const header = (spec.columns ?? []).map((label) => ({
        options: {
          bold: true,
          color: colours.onAccent,
          fill: { color: colours.accent },
        },
        text: label,
      }));
      const body = (spec.rows ?? []).map((row) =>
        row.map((cell) => ({
          options: { color: colours.ink, fill: { color: colours.card } },
          text: cell,
        }))
      );
      slide.addTable([header, ...body], {
        border: [
          { color: "E5E7EB", pt: 0.5 },
          { color: "E5E7EB", pt: 0.5 },
          { color: "E5E7EB", pt: 0.5 },
          { color: "E5E7EB", pt: 0.5 },
        ],
        colW: (spec.columns ?? []).map(
          () => 12.2 / Math.max(1, spec.columns?.length ?? 1)
        ),
        fontFace: "Calibri",
        fontSize: 13,
        h: 5.4,
        w: 12.2,
        x: 0.5,
        y: 1.05,
      });
    }

    if (spec.layout === "chart") {
      const kind = spec.chart ?? "column";
      slide.addChart(
        chartType(pptx, kind),
        [
          {
            labels: (spec.points ?? []).map((point) => point.label),
            name: spec.title || "Series",
            values: (spec.points ?? []).map((point) => point.value),
          },
        ],
        {
          barDir: kind === "bar" ? "bar" : "col",
          chartColors: [colours.accent, "3F6B2F", "B45309", "0F766E"],
          h: 5.4,
          showLegend: kind === "pie",
          showTitle: false,
          w: 12.2,
          x: 0.5,
          y: 1.05,
        }
      );
    }

    if (spec.layout === "image") {
      const picture = pictures[index];
      if (picture) {
        slide.addImage({
          data: picture.data,
          h: 5.3,
          w: 12.2,
          x: 0.55,
          y: 1.1,
        });
      }
    }

    if (spec.layout === "stats") {
      const items = spec.stats ?? [];
      const width = Math.min(3.8, 12.2 / Math.max(1, items.length) - 0.2);
      for (const [statIndex, item] of items.entries()) {
        const x = 0.5 + statIndex * (width + 0.2);
        slide.addShape("rect", {
          fill: { color: colours.card },
          h: 2.4,
          w: width,
          x,
          y: 2.2,
        });
        slide.addText(item.value, {
          align: "center",
          color: colours.accent,
          fontFace: "Calibri",
          fontSize: 28,
          h: 0.9,
          w: width,
          x,
          y: 2.45,
        });
        slide.addText(item.label, {
          align: "center",
          color: colours.muted,
          fontFace: "Calibri",
          fontSize: 14,
          h: 0.6,
          w: width,
          x,
          y: 3.4,
        });
      }
    }
  }

  const output = await pptx.write({ outputType: "nodebuffer" });
  return Buffer.from(output as Uint8Array);
}
