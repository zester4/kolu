import { toolkitSlugKey } from "@/lib/apps-slug";
import {
  composioCallsFromTool,
  toolkitForToolSlug,
} from "@/lib/composio/tool-calls";

const META_TOOLS = new Set([
  "COMPOSIO_GET_TOOL_SCHEMAS",
  "COMPOSIO_MANAGE_CONNECTIONS",
  "COMPOSIO_MULTI_EXECUTE_TOOL",
  "COMPOSIO_SEARCH_TOOLS",
  "COMPOSIO_SESSION_STATUS",
]);

export function assignedToolkitKeys(appSlugs: readonly string[]): Set<string> {
  return new Set(appSlugs.map((slug) => toolkitSlugKey(slug)).filter(Boolean));
}

export function toolkitKeyForTool(toolSlug: string): string | null {
  const found = toolkitForToolSlug(toolSlug);
  if (found) {
    return toolkitSlugKey(found.slug);
  }
  const [head] = toolSlug.split("_");
  return head ? toolkitSlugKey(head) : null;
}

// A meeting or call agent may only run tools from the apps the owner assigned.
// Meta-tools are allowed because the session itself is already limited to those apps.
export function toolAllowedForAssignedApps(input: {
  appSlugs: readonly string[];
  name: string;
  payload?: unknown;
}): { allow: boolean; reason: string } {
  if (input.appSlugs.length === 0) {
    if (
      META_TOOLS.has(input.name) ||
      /^[A-Z0-9]+_[A-Z0-9_]+$/.test(input.name)
    ) {
      return {
        allow: false,
        reason:
          "This agent has no assigned apps, so that app action cannot run.",
      };
    }
    return { allow: true, reason: "Not a connected-app action." };
  }

  const allowed = assignedToolkitKeys(input.appSlugs);
  const slugs = META_TOOLS.has(input.name)
    ? composioCallsFromTool(input.name, input.payload).map(
        (call) => call.toolSlug
      )
    : /^[A-Z0-9]+_[A-Z0-9_]+$/.test(input.name)
      ? [input.name]
      : [];

  if (input.name === "COMPOSIO_MULTI_EXECUTE_TOOL" && slugs.length === 0) {
    return { allow: true, reason: "No inner app action to check." };
  }

  for (const slug of slugs) {
    const key = toolkitKeyForTool(slug);
    if (!key || !allowed.has(key)) {
      return {
        allow: false,
        reason: `${slug} is not from an app assigned to this agent.`,
      };
    }
  }
  return { allow: true, reason: "Assigned app." };
}
