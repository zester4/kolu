import { asSchema } from "ai";
import { touchRecipeRun } from "@/lib/recipes/engine-store";
import {
  failRecipeRun,
  finishRecipeRun,
  type PreparedRecipeRun,
  prepareRecipeRun,
  recipeTools,
} from "@/lib/recipes/runner";
import { recipeToolLedgerId } from "@/lib/workflows/ledger-key";
import { withStepErrors } from "@/lib/workflows/step-errors";
import {
  settleToolOutput,
  type ToolManifestEntry,
  type ToolStepResult,
} from "@/lib/workflows/tool-bridge";
import { runToolOnce } from "@/lib/workflows/tool-ledger";

export async function resolveRecipeToolManifestStep({
  runId,
  userId,
  userRequest,
}: {
  runId: string;
  userId: string;
  userRequest: string;
}): Promise<ToolManifestEntry[]> {
  "use step";

  return await withStepErrors("resolveRecipeToolManifest", async () => {
    const tools = await recipeTools(userId, runId, userRequest);
    return Promise.all(
      Object.entries(tools).map(async ([name, tool]) => {
        const description =
          typeof tool.description === "function"
            ? tool.description({ context: undefined })
            : tool.description;
        const rawSchema = asSchema(tool.inputSchema).jsonSchema as unknown;
        const inputSchema = (
          typeof rawSchema === "function"
            ? await (rawSchema as () => unknown)()
            : await rawSchema
        ) as Record<string, unknown>;
        return {
          clientOnly: typeof tool.execute !== "function",
          description: description ?? "",
          inputSchema,
          name,
        };
      })
    );
  });
}

export async function runRecipeToolStep(args: {
  input: unknown;
  runId: string;
  toolCallId: string;
  toolName: string;
  userId: string;
  userRequest: string;
}): Promise<ToolStepResult> {
  "use step";

  const tools = await recipeTools(args.userId, args.runId, args.userRequest);
  const tool = tools[args.toolName];
  if (!tool?.execute) {
    return {
      modelOutput: null,
      output: { error: `Tool ${args.toolName} is not available.` },
    };
  }

  const checked = await asSchema(tool.inputSchema).validate?.(args.input);
  if (checked && !checked.success) {
    return {
      modelOutput: null,
      output: {
        error: `Invalid input for ${args.toolName}: ${String(checked.error)}`,
      },
    };
  }
  const input = checked?.success ? checked.value : args.input;

  try {
    const { execute } = tool;
    const output = await runToolOnce(
      args.toolName,
      async () => {
        const raw = await execute(
          input as never,
          {
            messages: [],
            toolCallId: args.toolCallId,
          } as never
        );
        return await settleToolOutput(raw);
      },
      recipeToolLedgerId({
        args: input,
        runId: args.runId,
        toolName: args.toolName,
      })
    );
    await touchRecipeRun(args.runId);
    return { modelOutput: null, output };
  } catch (error) {
    return {
      modelOutput: null,
      output: {
        error: `${args.toolName} failed: ${error instanceof Error ? error.message : String(error)}`,
      },
    };
  }
}

runRecipeToolStep.maxRetries = 0;

export async function prepareRecipeRunStep(runId: string) {
  "use step";
  return await withStepErrors("prepareRecipeRun", () =>
    prepareRecipeRun(runId)
  );
}

export async function finishRecipeRunStep(input: {
  prepared: PreparedRecipeRun;
  steps: readonly unknown[];
  text: string;
}) {
  "use step";
  return await withStepErrors("finishRecipeRun", () => finishRecipeRun(input));
}

export async function failRecipeRunStep(input: {
  error: string;
  prepared: PreparedRecipeRun;
}) {
  "use step";
  return await withStepErrors("failRecipeRun", () =>
    failRecipeRun({
      error: new Error(input.error),
      prepared: input.prepared,
    })
  );
}
