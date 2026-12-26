import { batchWriteNames } from "@/lib/composio/verify-write";
import { routeSkill } from "@/lib/decisions/skill-router";
import { allSkills, findSkill } from "@/lib/skills/catalog";
import { loadedSkills } from "@/lib/skills/loaded-store";
import { searchSkills } from "@/lib/skills/search";

export const SKILL_EXEMPT_TOOLS = new Set([
  "askQuestionnaire",
  "askSpecialist",
  "calculate",
  "dateMath",
  "findTools",
  "find_skill",
  "getTime",
  "list_skills",
  "load_skill",
  "missionDone",
  "missionNote",
  "missionPlan",
  "readMissionReference",
  "read_skill_resource",
]);

export type SkillRequirement =
  | { ok: true; reason: "exempt" | "loaded" | "none" }
  | {
      load: string;
      matches: string[];
      note: string;
      ok: false;
    };

function queryFor(toolName: string, payload: unknown): string {
  const inner =
    toolName === "COMPOSIO_MULTI_EXECUTE_TOOL" ? batchWriteNames(payload) : [];
  return [toolName, ...inner].join(" ");
}

export async function requireSkillBeforeAction(input: {
  payload?: unknown;
  scope: string;
  toolName: string;
  userId: string;
}): Promise<SkillRequirement> {
  if (SKILL_EXEMPT_TOOLS.has(input.toolName)) {
    return { ok: true, reason: "exempt" };
  }

  const query = queryFor(input.toolName, input.payload);
  const matches = searchSkills(allSkills(), query).filter(
    (skill) => !skill.always
  );
  if (matches.length === 0) {
    return { ok: true, reason: "none" };
  }

  const loaded = await loadedSkills(input.userId, input.scope);
  if (matches.some((skill) => loaded.has(skill.name))) {
    return { ok: true, reason: "loaded" };
  }

  // Jev can pick among hundreds of skills. A timeout or a disabled decisions
  // engine falls back to the keyword matches above.
  const routed = await routeSkill(query, { userId: input.userId });
  const preferred =
    routed && findSkill(routed.skillName) ? routed.skillName : matches[0]?.name;

  if (preferred && loaded.has(preferred)) {
    return { ok: true, reason: "loaded" };
  }

  const load = preferred ?? matches[0].name;
  return {
    load,
    matches: matches.map((skill) => skill.name),
    note: `Load the skill ${load} with load_skill before calling ${input.toolName}. If no skill matches, find_skill returns nothing and you may use professional judgment.`,
    ok: false,
  };
}
