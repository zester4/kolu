import { z } from "zod";

export const blueprintDataSchema = z.object({
  approvalRules: z
    .array(
      z.object({
        action: z.string().trim().min(1).max(200),
        limit: z.string().trim().max(120).optional(),
        requiresApproval: z.boolean(),
      })
    )
    .max(50)
    .default([]),
  businessModel: z.string().trim().max(2000).default(""),
  companyName: z.string().trim().max(160).default(""),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/)
    .default("USD"),
  customerSegments: z
    .array(z.string().trim().min(1).max(160))
    .max(50)
    .default([]),
  description: z.string().trim().max(4000).default(""),
  goals: z
    .array(
      z.object({
        metric: z.string().trim().max(120),
        name: z.string().trim().min(1).max(160),
        target: z.string().trim().max(120),
      })
    )
    .max(50)
    .default([]),
  industry: z.string().trim().max(120).default(""),
  locations: z.array(z.string().trim().min(1).max(300)).max(50).default([]),
  operatingPrinciples: z
    .array(z.string().trim().min(1).max(500))
    .max(50)
    .default([]),
  policies: z
    .array(
      z.object({
        category: z.string().trim().max(120).default(""),
        name: z.string().trim().min(1).max(160),
        rule: z.string().trim().min(1).max(2000),
      })
    )
    .max(100)
    .default([]),
  products: z.array(z.string().trim().min(1).max(160)).max(50).default([]),
  revenueStreams: z
    .array(
      z.object({
        cadence: z.string().trim().max(80).default(""),
        currency: z
          .string()
          .trim()
          .toUpperCase()
          .regex(/^[A-Z]{3}$/)
          .default("USD"),
        model: z.string().trim().max(120).default(""),
        name: z.string().trim().min(1).max(160),
        price: z.string().trim().max(40).default(""),
      })
    )
    .max(50)
    .default([]),
  teamRoles: z
    .array(
      z.object({
        owner: z.string().trim().max(160).default(""),
        responsibilities: z.string().trim().max(2000).default(""),
        role: z.string().trim().min(1).max(160),
      })
    )
    .max(50)
    .default([]),
  timeZone: z.string().trim().max(100).default("UTC"),
  website: z
    .string()
    .trim()
    .max(300)
    .refine(
      (value) => !value || z.string().url().safeParse(value).success,
      "Website must be a valid URL."
    )
    .default(""),
  workflows: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(160),
        steps: z.array(z.string().trim().min(1).max(500)).max(30).default([]),
        trigger: z.string().trim().max(500).default(""),
      })
    )
    .max(50)
    .default([]),
});

export type BlueprintData = z.infer<typeof blueprintDataSchema>;

export function normalizeBlueprintData(value: unknown): BlueprintData {
  return blueprintDataSchema.parse(value ?? {});
}

export const EMPTY_BLUEPRINT: BlueprintData = {
  approvalRules: [],
  businessModel: "",
  companyName: "",
  currency: "USD",
  customerSegments: [],
  description: "",
  goals: [],
  industry: "",
  locations: [],
  operatingPrinciples: [],
  policies: [],
  products: [],
  revenueStreams: [],
  teamRoles: [],
  timeZone: "UTC",
  website: "",
  workflows: [],
};
