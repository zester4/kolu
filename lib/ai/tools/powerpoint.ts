import "server-only";

import type { UIMessageStreamWriter } from "ai";
import { tool } from "ai";
import { z } from "zod";
import {
  deliverDocument,
  fileNameFor,
  storeLogoPreview,
} from "@/lib/ai/tools/document-steps";
import {
  type PresentationModel,
  renderPptx,
  SLIDE_LAYOUTS,
} from "@/lib/documents/powerpoint";
import type { StoredAgentFile } from "@/lib/files/agent-files";
import { storedFileResult } from "@/lib/files/file-result";
import type { ChatMessage } from "@/lib/types";

const slideSchema = z.object({
  attribution: z.string().max(160).optional(),
  bullets: z.array(z.string().min(1).max(240)).max(12).optional(),
  chart: z.enum(["bar", "column", "line", "pie"]).optional(),
  columns: z.array(z.string().min(1).max(80)).max(8).optional(),
  image: z.string().max(4000).optional(),
  layout: z.enum(SLIDE_LAYOUTS),
  left: z.array(z.string().min(1).max(240)).max(10).optional(),
  notes: z.string().max(2000).optional(),
  points: z
    .array(z.object({ label: z.string().max(80), value: z.number() }))
    .max(24)
    .optional(),
  quote: z.string().max(400).optional(),
  right: z.array(z.string().min(1).max(240)).max(10).optional(),
  rows: z
    .array(z.array(z.string().max(200)))
    .max(20)
    .optional(),
  stats: z
    .array(
      z.object({
        label: z.string().min(1).max(80),
        value: z.string().min(1).max(40),
      })
    )
    .max(4)
    .optional(),
  subtitle: z.string().max(200).optional(),
  title: z.string().max(160).optional(),
});

export const presentationInput = z.object({
  accent: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour such as #1e3a5f."),
  companyName: z.string().max(120).optional(),
  logo: z.string().max(4000).optional(),
  slides: z.array(slideSchema).min(1).max(40),
  theme: z.enum(["light", "dark"]).optional(),
  title: z.string().min(1).max(160),
});

export function createPresentationTool({
  dataStream,
  onFile,
  userId,
}: {
  dataStream?: UIMessageStreamWriter<ChatMessage>;
  onFile?: (file: StoredAgentFile) => void;
  userId: string;
}) {
  return tool({
    description:
      "Make a PowerPoint deck (.pptx) and send it to the person, for a talk, a pitch or a review they will present. Give title, accent, optional theme (light or dark), logo and companyName, and slides. Layouts: title, section, bullets, two-column, table, chart (bar, column, line or pie, native and editable), image, quote, stats, closing. Speaker notes are optional on each slide. To attach the file, pass the returned handle. Only say a deck exists when this tool returns a url.",
    execute: async (input) => {
      const model: PresentationModel = {
        accent: input.accent,
        companyName: input.companyName,
        logo: input.logo,
        slides: input.slides,
        theme: input.theme,
        title: input.title,
      };
      const bytes = await renderPptx(model);
      const logoUrl = await storeLogoPreview(
        { logo: input.logo },
        userId,
        fileNameFor(input.title, "")
      );
      const file = await deliverDocument({
        bytes,
        dataStream,
        logoUrl,
        mediaType:
          "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        name: fileNameFor(input.title, ".pptx"),
        onFile,
        userId,
      });
      return storedFileResult(file);
    },
    inputSchema: presentationInput,
  });
}
