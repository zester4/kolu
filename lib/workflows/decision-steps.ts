import { routedSkillPrompt } from "@/lib/decisions/skill-router";

export async function routeSkillStep(input: {
  chatId?: string | null;
  task: string;
  userId: string;
}): Promise<string | null> {
  "use step";

  return await routedSkillPrompt(input.task, {
    chatId: input.chatId,
    userId: input.userId,
  });
}
