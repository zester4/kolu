import type { ToolSet } from "ai";
import { rememberSkill } from "@/lib/skills/loaded-store";
import { requireSkillBeforeAction } from "@/lib/skills/require";

export type SkillGateContext = {
  scope: string;
  userId: string;
};

// Central skill rule: a relevant skill must be loaded before any other tool
// runs. Skill tools themselves stay callable. The check stays on when
// decisions are disabled.
export function withSkillGate(
  tools: ToolSet,
  context: SkillGateContext
): ToolSet {
  const gated: ToolSet = {};
  for (const [name, definition] of Object.entries(tools)) {
    const original = definition as ToolSet[string] & {
      execute?: (input: unknown, options: unknown) => Promise<unknown>;
    };
    if (!original.execute) {
      gated[name] = definition;
      continue;
    }
    gated[name] = {
      ...original,
      execute: async (input: unknown, options: unknown) => {
        if (name === "load_skill") {
          const result = await original.execute?.(input, options);
          const skillName =
            result &&
            typeof result === "object" &&
            "skill" in result &&
            typeof (result as { skill: unknown }).skill === "string"
              ? (result as { skill: string }).skill
              : null;
          if (skillName) {
            await rememberSkill(context.userId, context.scope, skillName);
          }
          return result;
        }

        const requirement = await requireSkillBeforeAction({
          payload: input,
          scope: context.scope,
          toolName: name,
          userId: context.userId,
        });
        if (!requirement.ok) {
          return {
            error: requirement.note,
            loadSkill: requirement.load,
            matches: requirement.matches,
            status: "skill_required",
          };
        }
        return original.execute?.(input, options);
      },
    } as ToolSet[string];
  }
  return gated;
}
