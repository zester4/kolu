import { z } from "zod";
import { auth } from "@/app/(auth)/auth";
import {
  approveBlueprint,
  getBlueprint,
  restoreBlueprintRevision,
  saveBlueprint,
} from "@/lib/business-artifacts/store";

const blueprintSchema = z.object({
  approvalRules: z
    .array(
      z.object({
        action: z.string().trim().min(1).max(200),
        limit: z.string().trim().max(120).optional(),
        requiresApproval: z.boolean(),
      })
    )
    .max(50),
  companyName: z.string().trim().min(1).max(160),
  customerSegments: z.array(z.string().trim().min(1).max(160)).max(50),
  description: z.string().trim().max(4000),
  goals: z
    .array(
      z.object({
        metric: z.string().trim().max(120),
        name: z.string().trim().min(1).max(160),
        target: z.string().trim().max(120),
      })
    )
    .max(50),
  industry: z.string().trim().max(120),
  operatingPrinciples: z.array(z.string().trim().min(1).max(500)).max(50),
  products: z.array(z.string().trim().min(1).max(160)).max(50),
  website: z
    .string()
    .trim()
    .max(300)
    .refine(
      (value) => !value || z.string().url().safeParse(value).success,
      "Website must be a valid URL."
    ),
});

const saveSchema = blueprintSchema.extend({
  expectedVersion: z.number().int().min(0),
});

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("approve"),
    expectedVersion: z.number().int().min(1),
  }),
  z.object({
    action: z.literal("restore"),
    expectedVersion: z.number().int().min(1),
    version: z.number().int().min(1),
  }),
]);

async function memberId() {
  const session = await auth();
  if (!session?.user?.id || session.user.type === "guest") {
    return null;
  }
  return session.user.id;
}

export async function GET() {
  const userId = await memberId();
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  return Response.json({ blueprint: await getBlueprint(userId) });
}

export async function PUT(request: Request) {
  const userId = await memberId();
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const parsed = saveSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { details: parsed.error.flatten(), error: "Invalid blueprint" },
      { status: 400 }
    );
  }

  const { expectedVersion, ...data } = parsed.data;
  const saved = await saveBlueprint(userId, data, expectedVersion);
  if (!saved) {
    return Response.json(
      {
        error:
          "This Blueprint changed in another session. Reload the latest version before saving.",
      },
      { status: 409 }
    );
  }
  return Response.json({ blueprint: await getBlueprint(userId) });
}

export async function POST(request: Request) {
  const userId = await memberId();
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const parsed = actionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: "Unsupported or invalid Blueprint action" },
      { status: 400 }
    );
  }

  const result =
    parsed.data.action === "approve"
      ? await approveBlueprint(userId, parsed.data.expectedVersion)
      : await restoreBlueprintRevision(
          userId,
          parsed.data.version,
          parsed.data.expectedVersion
        );

  if (!result) {
    const current = await getBlueprint(userId);
    return Response.json(
      {
        error: current
          ? "The Blueprint changed or the selected revision is unavailable. Reload and try again."
          : "Blueprint not found.",
      },
      { status: current ? 409 : 404 }
    );
  }
  return Response.json({ blueprint: await getBlueprint(userId) });
}
