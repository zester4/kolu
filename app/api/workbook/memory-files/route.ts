import { z } from "zod";
import {
  ensureDefaultMemoryFiles,
  listMemoryFiles,
  MAX_FILE_CHARS,
  writeMemoryFile,
} from "@/lib/business/memory-files";
import { badInput, currentPlanOwner, unauthorized } from "@/lib/voice/api-auth";

const createSchema = z.object({
  content: z.string().max(MAX_FILE_CHARS),
  description: z.string().max(300).optional(),
  name: z.string().min(1).max(64),
});

export async function GET() {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  await ensureDefaultMemoryFiles(userId);
  const files = await listMemoryFiles(userId);
  return Response.json({
    files: files.map((file) => ({
      description: file.description,
      name: file.name,
      updatedAt: file.updatedAt.toISOString(),
    })),
  });
}

export async function POST(request: Request) {
  const userId = await currentPlanOwner();
  if (!userId) {
    return unauthorized();
  }
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badInput("Check the file name and content.");
  }
  try {
    const saved = await writeMemoryFile({
      content: parsed.data.content,
      description: parsed.data.description,
      mode: "replace",
      rawName: parsed.data.name,
      userId,
      writtenBy: "owner",
    });
    return Response.json(
      {
        file: {
          content: saved.content,
          description: saved.description,
          name: saved.name,
          updatedAt: saved.updatedAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return badInput(
      error instanceof Error ? error.message : "That file could not be saved."
    );
  }
}
