import { WorkflowAgent } from "@ai-sdk/workflow";
import { isStepCount, type ToolSet } from "ai";
import { RECIPE_MAX_STEPS } from "@/lib/ai/budgets";
import { stallStopWhen } from "@/lib/ai/loop-guard";
import { unattendedModelId } from "@/lib/ai/models";
import { poolPrepareStep, withToolFinder } from "@/lib/ai/tool-pool";
import { creditCheckStep } from "@/lib/workflows/credit-steps";
import {
  failRecipeRunStep,
  finishRecipeRunStep,
  prepareRecipeRunStep,
  resolveRecipeToolManifestStep,
  runRecipeToolStep,
} from "@/lib/workflows/recipe-tool-steps";
import { bridgeToolManifest } from "@/lib/workflows/tool-bridge";

export type RecipeRunPayload = {
  runId: string;
};

// One recipe run as a durable workflow. Each model call and each tool call is
// a step. Mutating tools use a retry-stable ledger key, so a replay after a
// send does not send again.
export async function durableRecipeRun(input: RecipeRunPayload) {
  "use workflow";

  const preparedResult = await prepareRecipeRunStep(input.runId);
  if (!preparedResult.ok) {
    return preparedResult;
  }
  const { prepared } = preparedResult;
  const modelId = unattendedModelId();

  try {
    const manifest = await resolveRecipeToolManifestStep({
      runId: prepared.runId,
      userId: prepared.userId,
      userRequest: prepared.userRequest,
    });
    const tools: ToolSet = withToolFinder({
      ...bridgeToolManifest(manifest, (args) =>
        runRecipeToolStep({
          ...args,
          runId: prepared.runId,
          userId: prepared.userId,
          userRequest: prepared.userRequest,
        })
      ),
    });
    const agent = new WorkflowAgent({
      includeMessagesInToolExecution: false,
      instructions: prepared.instructions,
      model: modelId,
      prepareStep: async ({ messages }) => {
        await creditCheckStep({
          modelId,
          userId: prepared.userId,
          userType: "regular",
        });
        return poolPrepareStep(tools)({ messages });
      },
      stopWhen: [isStepCount(RECIPE_MAX_STEPS), stallStopWhen()],
      telemetry: {
        functionId: "durable-recipe-run",
        isEnabled: true,
        recordInputs: false,
        recordOutputs: false,
      },
      tools,
    });
    const result = await agent.generate({
      messages: [{ content: prepared.prompt, role: "user" }],
    });
    return await finishRecipeRunStep({
      prepared,
      steps: result.steps,
      text: result.text,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "The recipe run failed.";
    return await failRecipeRunStep({ error: message, prepared });
  }
}
