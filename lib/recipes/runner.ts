import "server-only";

import { generateText, stepCountIs, type ToolSet } from "ai";
import { loadAgentContext } from "@/lib/ai/agent-context";
import { RECIPE_MAX_STEPS } from "@/lib/ai/budgets";
import {
  capHandoffNote,
  inspectLoop,
  stallStopWhen,
} from "@/lib/ai/loop-guard";
import { unattendedModelId } from "@/lib/ai/models";
import { getLanguageModel } from "@/lib/ai/providers";
import { poolPrepareStep, withToolFinder } from "@/lib/ai/tool-pool";
import { repairInvalidToolInput } from "@/lib/ai/tool-repair";
import { getAppsAgentTools } from "@/lib/ai/tools/apps";
import { skillTools } from "@/lib/ai/tools/skill-tools";
import { entitledPlanFor } from "@/lib/billing/subscriptions";
import { ensureDefaultMemoryFiles } from "@/lib/business/memory-files";
import { MEMORY_POLICY } from "@/lib/business/memory-policy";
import { getUserTimeZone } from "@/lib/business/store";
import { withRoutedSkill } from "@/lib/decisions/skill-router";
import { nativeMissionTools } from "@/lib/missions/native-tools";
import { gateBackgroundTools } from "@/lib/policy/gate";
import { RECIPES } from "@/lib/recipes/catalog";
import {
  bumpInstalledRecipeAfterRun,
  claimRecipeRun,
  createRecipeRun,
  getInstalledRecipe,
  getRecipeRun,
  MAX_RECIPE_RETRIES,
  markRecipeRun,
  touchRecipeRun,
} from "@/lib/recipes/engine-store";
import { buildRecipePrompt } from "@/lib/recipes/rules";
import { alertOwnerFailure } from "@/lib/recovery/alerts";
import { recordBackgroundFailure } from "@/lib/recovery/failures";
import { skillInstructions } from "@/lib/skills/catalog";

const RECIPE_INSTRUCTIONS = `You are Yed running an installed business recipe. Follow the shared autonomy tiers. Follow the steps in order. Use the connected-app tools for the named apps. Plan, act, verify writes by re-reading the record, then report. High-impact actions wait for the owner's approval in code; if a tool returns queued_for_approval, stop that step and continue with work that does not depend on it. If you hit the step cap or stall, say what is done and what remains; do not claim the recipe finished. Report what you did, what is waiting, and the KPI if you can measure it.

${MEMORY_POLICY}`;

export async function recipeTools(
  userId: string,
  recipeRunId: string,
  userRequest?: string | null
): Promise<ToolSet> {
  const tools: ToolSet = withToolFinder({
    ...nativeMissionTools(userId, (await getUserTimeZone(userId)) ?? "UTC"),
    ...(await getAppsAgentTools(userId)),
    ...skillTools,
  });
  return gateBackgroundTools(tools, {
    chatId: null,
    recipeRunId,
    surface: "recipe",
    userId,
    userRequest,
  });
}

export function enqueueRecipeRun(input: {
  idempotencyKey: string;
  installedRecipeId: string;
  triggerEventId?: string | null;
  userId: string;
}) {
  return createRecipeRun(input);
}

export type PreparedRecipeRun = {
  installedRecipeId: string;
  instructions: string;
  prompt: string;
  retryCount: number;
  runId: string;
  stepSummary: string;
  title: string;
  userId: string;
  userRequest: string;
};

export async function prepareRecipeRun(
  runId: string
): Promise<
  { ok: false; retry: boolean } | { ok: true; prepared: PreparedRecipeRun }
> {
  const run = await getRecipeRun(runId);
  if (!run) {
    return { ok: false, retry: false };
  }
  if (
    run.status === "succeeded" ||
    run.status === "dead" ||
    run.status === "waiting_approval"
  ) {
    return { ok: false, retry: false };
  }
  const installed = await getInstalledRecipe(run.userId, run.installedRecipeId);
  if (!installed || installed.status === "paused") {
    await markRecipeRun(run.id, {
      error: "The recipe is paused or no longer installed.",
      finishedAt: new Date(),
      status: "failed",
    });
    return { ok: false, retry: false };
  }
  if (!(await entitledPlanFor(run.userId))) {
    await markRecipeRun(run.id, {
      error: "Choose a plan to run recipes.",
      finishedAt: new Date(),
      status: "failed",
    });
    return { ok: false, retry: false };
  }

  const recipe = RECIPES.find((item) => item.id === installed.recipeId);
  if (!recipe) {
    await markRecipeRun(run.id, {
      error: "The catalog no longer has this recipe.",
      finishedAt: new Date(),
      status: "failed",
    });
    return { ok: false, retry: false };
  }

  // A retry must not re-enter a run whose lease is still live. That would
  // repeat sends and other writes from the first attempt. A crashed run whose
  // lease expired can be claimed again.
  const claimed = await claimRecipeRun(run.id);
  if (!claimed) {
    return { ok: false, retry: false };
  }
  if (claimed.retryCount >= MAX_RECIPE_RETRIES) {
    await markRecipeRun(run.id, {
      error: "The recipe run stopped after too many attempts.",
      finishedAt: new Date(),
      status: "dead",
    });
    return { ok: false, retry: false };
  }
  await ensureDefaultMemoryFiles(run.userId);
  const userRequest = buildRecipePrompt(recipe);
  return {
    ok: true,
    prepared: {
      installedRecipeId: installed.id,
      instructions: await withRoutedSkill(
        `${RECIPE_INSTRUCTIONS}\n\n${skillInstructions()}\n\n${await loadAgentContext(run.userId, new Date())}`,
        userRequest,
        { userId: run.userId }
      ),
      prompt: [
        userRequest,
        installed.kpiTargets && Object.keys(installed.kpiTargets).length > 0
          ? `KPI targets: ${JSON.stringify(installed.kpiTargets)}`
          : "",
        installed.config && Object.keys(installed.config).length > 0
          ? `Owner config: ${JSON.stringify(installed.config)}`
          : "",
      ]
        .filter(Boolean)
        .join("\n\n"),
      retryCount: claimed.retryCount,
      runId: run.id,
      stepSummary: recipe.steps.join(" → ").slice(0, 2000),
      title: installed.title,
      userId: run.userId,
      userRequest,
    },
  };
}

export async function finishRecipeRun(input: {
  prepared: PreparedRecipeRun;
  steps: readonly unknown[];
  text: string;
}): Promise<{ ok: boolean; retry: boolean }> {
  const inspection = inspectLoop({
    maxSteps: RECIPE_MAX_STEPS,
    steps: input.steps as never,
  });
  const summary = capHandoffNote({
    inspection,
    surface: "recipe",
    text: input.text.trim() || "The recipe finished without a written summary.",
  });
  const waiting = /queued_for_approval/i.test(summary);
  await markRecipeRun(input.prepared.runId, {
    error: null,
    finishedAt: new Date(),
    outputSummary: summary.slice(0, 4000),
    status: waiting ? "waiting_approval" : "succeeded",
    stepSummary: input.prepared.stepSummary,
  });
  const installed = await getInstalledRecipe(
    input.prepared.userId,
    input.prepared.installedRecipeId
  );
  if (installed) {
    await bumpInstalledRecipeAfterRun(installed);
  }
  return { ok: true, retry: false };
}

export async function failRecipeRun(input: {
  error: unknown;
  prepared: PreparedRecipeRun;
}): Promise<{ ok: boolean; retry: boolean }> {
  const message =
    input.error instanceof Error
      ? input.error.message
      : "The recipe run failed.";
  const retryCount = input.prepared.retryCount + 1;
  const exhausted = retryCount >= MAX_RECIPE_RETRIES;
  await markRecipeRun(input.prepared.runId, {
    error: message.slice(0, 2000),
    finishedAt: exhausted ? new Date() : null,
    retryCount,
    status: exhausted ? "dead" : "failed",
  });
  if (exhausted) {
    await recordBackgroundFailure({
      attempts: retryCount,
      error: message,
      source: "recipe",
      sourceId: input.prepared.runId,
      userId: input.prepared.userId,
    });
    await alertOwnerFailure({
      critical: true,
      source: "recipe",
      text: `Recipe "${input.prepared.title}" failed after ${retryCount} attempts: ${message.slice(0, 240)}`,
      userId: input.prepared.userId,
    });
  }
  return { ok: false, retry: !exhausted };
}

export async function executeRecipeRun(runId: string): Promise<{
  ok: boolean;
  retry: boolean;
}> {
  const preparedResult = await prepareRecipeRun(runId);
  if (!preparedResult.ok) {
    return preparedResult;
  }
  const { prepared } = preparedResult;
  try {
    const tools = await recipeTools(
      prepared.userId,
      prepared.runId,
      prepared.userRequest
    );
    const prepareTools = poolPrepareStep(tools);
    const result = await generateText({
      instructions: prepared.instructions,
      model: getLanguageModel(unattendedModelId()),
      prepareStep: async (step) => {
        await touchRecipeRun(prepared.runId);
        return prepareTools(step);
      },
      prompt: prepared.prompt,
      repairToolCall: repairInvalidToolInput,
      stopWhen: [stepCountIs(RECIPE_MAX_STEPS), stallStopWhen()],
      tools,
    });
    return await finishRecipeRun({
      prepared,
      steps: result.steps,
      text: result.text,
    });
  } catch (error) {
    return await failRecipeRun({ error, prepared });
  }
}
