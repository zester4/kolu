const PRELOADED_SKILL = /## Pre-loaded skill: ([a-z0-9-]+)/;

export function preloadedSkillSlugFromInstructions(
  instructions: string
): string | null {
  const match = instructions.match(PRELOADED_SKILL);
  return match?.[1] ?? null;
}
