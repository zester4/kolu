import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { jsonSchema, type ToolSet, tool } from "ai";
import { eq } from "drizzle-orm";
import { POST as runMeetingTool } from "@/app/api/meetings/tools/[meetingId]/[name]/route";
import {
  setAppsSessionToolsLoaderForTests,
  setConnectedToolkitSlugsLoaderForTests,
} from "@/lib/ai/tools/apps";
import { db } from "@/lib/db/queries";
import { meeting, meetingAgent, user } from "@/lib/db/schema";
import { meetingAgentInputSchema } from "@/lib/meetings/agent-input";
import { MEETING_NATIVE_TOOL_NAMES } from "@/lib/meetings/native-tools";
import { buildMeetingTools } from "@/lib/meetings/recall";
import { meetingThinkToken } from "@/lib/meetings/think-auth";
import { meetingThinkTools } from "@/lib/meetings/think-tools";
import { meetingToolSet } from "@/lib/meetings/tool-set-cache";
import { runTool } from "@/lib/voice/call-tool-run";
import { callToolDefinitions } from "@/lib/voice/call-tool-schema";

const hasDatabase = Boolean(process.env.POSTGRES_URL);

const ASSIGNED_APPS = [
  { name: "Gmail", slug: "gmail" },
  { name: "Google Calendar", slug: "google-calendar" },
  { name: "Google Sheets", slug: "googlesheets" },
  { name: "Context.dev", slug: "contextdev" },
] as const;

const CONNECTED = [
  "gmail",
  "googlecalendar",
  "googlesheets",
  "contextdev",
  "slack",
  "cluesomcp",
];

const COMPOSIO_META = [
  "COMPOSIO_GET_TOOL_SCHEMAS",
  "COMPOSIO_MULTI_EXECUTE_TOOL",
  "COMPOSIO_SEARCH_TOOLS",
] as const;

const BUILTIN_MEETING_TOOLS = [
  ...MEETING_NATIVE_TOOL_NAMES,
  "approvalStatus",
  "calculate",
  "create_task",
  "find_skill",
  "get_business_facts",
  "inspect_screen",
  "knowledgeRead",
  "knowledgeSearch",
  "leave_meeting",
  "list_skills",
  "load_skill",
  "meeting_roster",
  "read_meeting_chat",
  "read_skill_resource",
  "send_meeting_chat",
  "share_meeting_media",
] as const;

function mockAppTools(toolkits: string[] | undefined): ToolSet {
  const allowed = new Set(toolkits ?? []);
  const search = tool({
    description: "Search assigned app actions",
    execute: (input) => ({
      allowedApps: [...allowed].sort(),
      queries: input,
      results: [{ tool_slug: "GMAIL_FETCH_EMAILS", toolkit: "gmail" }],
    }),
    inputSchema: jsonSchema({
      properties: {
        queries: { items: { type: "string" }, type: "array" },
      },
      type: "object",
    }),
  });
  const schemas = tool({
    description: "Read an action schema",
    execute: (input) => ({ allowedApps: [...allowed].sort(), input }),
    inputSchema: jsonSchema({
      properties: {
        tool_slugs: { items: { type: "string" }, type: "array" },
      },
      type: "object",
    }),
  });
  const execute = tool({
    description: "Run assigned app actions",
    execute: (input) => {
      const batch = input as {
        tools?: { tool_slug?: string }[];
      };
      const slug = batch.tools?.[0]?.tool_slug ?? "";
      const toolkit = slug.split("_")[0]?.toLowerCase() ?? "";
      if (toolkit && !allowed.has(toolkit) && toolkit !== "googlecalendar") {
        return { error: `${toolkit} is not assigned to this meeting agent.` };
      }
      return {
        allowedApps: [...allowed].sort(),
        data: { messages: [{ id: "m1", subject: "Investor overview" }] },
        ran: slug,
      };
    },
    inputSchema: jsonSchema({
      properties: { tools: { type: "array" } },
      type: "object",
    }),
  });
  return {
    COMPOSIO_GET_TOOL_SCHEMAS: schemas,
    COMPOSIO_MULTI_EXECUTE_TOOL: execute,
    COMPOSIO_SEARCH_TOOLS: search,
  };
}

describe("meeting agent assigned app tools", { skip: !hasDatabase }, () => {
  let userId = "";
  let agentId = "";
  let meetingId = "";
  const createdSessions: { toolkits: string[] | undefined; userId: string }[] =
    [];
  const previousComposio = process.env.COMPOSIO_API_KEY;
  const previousDecisions = process.env.DECISIONS_ENABLED;
  const previousAuth = process.env.AUTH_SECRET;
  const previousPublic = process.env.PUBLIC_API_BASE_URL;

  before(async () => {
    process.env.COMPOSIO_API_KEY = "test-composio-key";
    process.env.DECISIONS_ENABLED = "0";
    process.env.AUTH_SECRET ??= "test-meeting-app-tools-secret";
    process.env.PUBLIC_API_BASE_URL ??= "https://app.example";
    setConnectedToolkitSlugsLoaderForTests(() => Promise.resolve(CONNECTED));
    setAppsSessionToolsLoaderForTests(({ toolkits, userId: ownerId }) => {
      createdSessions.push({ toolkits, userId: ownerId });
      return Promise.resolve(mockAppTools(toolkits));
    });

    const [created] = await db
      .insert(user)
      .values({
        email: `meeting-apps-${Date.now()}@example.test`,
        name: "Alexis",
        subscriptionPlan: "growth",
        subscriptionStatus: "active",
      })
      .returning({ id: user.id });
    userId = created.id;

    const parsed = meetingAgentInputSchema.parse({
      aiModel: "claude-haiku-5-5",
      apps: [...ASSIGNED_APPS],
      name: "Sami",
      voiceModel: "flux-alexis-en",
    });
    const [agent] = await db
      .insert(meetingAgent)
      .values({ ...parsed, userId })
      .returning();
    agentId = agent.id;

    const [row] = await db
      .insert(meeting)
      .values({
        agentId,
        aiModel: "claude-haiku-5-5",
        botId: `bot-apps-${Date.now()}`,
        botName: "Sami",
        meetingUrl: "https://meet.google.com/app-tools-meet",
        status: "live",
        userId,
        voiceModel: "flux-alexis-en",
      })
      .returning({ id: meeting.id });
    meetingId = row.id;
  });

  after(async () => {
    setAppsSessionToolsLoaderForTests(null);
    setConnectedToolkitSlugsLoaderForTests(null);
    if (previousComposio === undefined) {
      delete process.env.COMPOSIO_API_KEY;
    } else {
      process.env.COMPOSIO_API_KEY = previousComposio;
    }
    if (previousDecisions === undefined) {
      delete process.env.DECISIONS_ENABLED;
    } else {
      process.env.DECISIONS_ENABLED = previousDecisions;
    }
    if (previousAuth === undefined) {
      delete process.env.AUTH_SECRET;
    } else {
      process.env.AUTH_SECRET = previousAuth;
    }
    if (previousPublic === undefined) {
      delete process.env.PUBLIC_API_BASE_URL;
    } else {
      process.env.PUBLIC_API_BASE_URL = previousPublic;
    }
    if (!userId) {
      return;
    }
    await db.delete(meeting).where(eq(meeting.userId, userId));
    await db.delete(meetingAgent).where(eq(meetingAgent.userId, userId));
    await db.delete(user).where(eq(user.id, userId));
  });

  it("saves the four assigned apps on the meeting agent", async () => {
    const [saved] = await db
      .select({ apps: meetingAgent.apps })
      .from(meetingAgent)
      .where(eq(meetingAgent.id, agentId));
    assert.deepEqual(
      saved?.apps.map((app) => app.slug),
      ["gmail", "google-calendar", "googlesheets", "contextdev"]
    );
  });

  it("gives the live meeting exactly the assigned apps plus built-ins", async () => {
    createdSessions.length = 0;
    const tools = await meetingThinkTools(
      userId,
      meetingId,
      ASSIGNED_APPS.map((app) => app.slug)
    );
    const names = Object.keys(tools).sort();
    for (const name of COMPOSIO_META) {
      assert.equal(name in tools, true, name);
    }
    for (const name of BUILTIN_MEETING_TOOLS) {
      assert.equal(name in tools, true, name);
    }
    assert.equal("slack" in tools, false);
    assert.deepEqual(createdSessions.at(-1)?.toolkits, [
      "gmail",
      "googlecalendar",
      "googlesheets",
      "contextdev",
    ]);
    assert.equal(createdSessions.at(-1)?.userId, userId);
    const allowed = new Set<string>([
      ...COMPOSIO_META,
      ...BUILTIN_MEETING_TOOLS,
    ]);
    const extra = names.filter((name) => !allowed.has(name));
    assert.deepEqual(extra, []);
  });

  it("does not open a Composio session for unselected apps", async () => {
    createdSessions.length = 0;
    await meetingThinkTools(userId, meetingId, ["gmail"]);
    assert.deepEqual(createdSessions.at(-1)?.toolkits, ["gmail"]);
  });

  it("gives a meeting with no agent no connected-app tools", async () => {
    createdSessions.length = 0;
    const tools = await meetingThinkTools(userId, meetingId, []);
    assert.equal("COMPOSIO_SEARCH_TOOLS" in tools, false);
    assert.equal("create_task" in tools, true);
    assert.equal(createdSessions.length, 0);
  });

  it("registers the assigned-app tools on a Claude Haiku 5.5 meeting", async () => {
    const [agent] = await db
      .select()
      .from(meetingAgent)
      .where(eq(meetingAgent.id, agentId));
    const built = await buildMeetingTools(
      userId,
      meetingId,
      {
        aiModel: "claude-haiku-5-5",
        meetingUrl: "https://meet.google.com/app-tools-meet",
        voiceModel: "flux-alexis-en",
      },
      agent,
      "https://app.example"
    );
    const functionNames = built.functions.map((item) => item.name);
    for (const name of COMPOSIO_META) {
      assert.equal(functionNames.includes(name), true, name);
    }
    assert.match(built.prompt, /Gmail/);
    assert.match(built.prompt, /Google Calendar/);
    assert.match(built.prompt, /Google Sheets/);
    assert.match(built.prompt, /Context.dev/);
    assert.match(built.prompt, /COMPOSIO_MULTI_EXECUTE_TOOL/);
    assert.equal(built.think.model, "claude-haiku-5-5");
    const search = built.functions.find(
      (item) => item.name === "COMPOSIO_SEARCH_TOOLS"
    );
    assert.equal(search?.parameters.type, "object");
    assert.equal(
      search?.endpoint.url,
      `https://app.example/api/meetings/tools/${meetingId}/COMPOSIO_SEARCH_TOOLS`
    );
  });

  it("serializes Composio jsonSchema tools as Deepgram functions", () => {
    const definitions = callToolDefinitions(mockAppTools(["gmail"]), {
      provider: "anthropic",
    });
    const search = definitions.find(
      (item) => item.name === "COMPOSIO_SEARCH_TOOLS"
    );
    assert.equal(search?.parameters.type, "object");
    assert.equal(
      (search?.parameters.properties as { queries?: { type?: string } }).queries
        ?.type,
      "array"
    );
  });

  it("runs a meeting app tool and returns the result", async () => {
    const tools = await meetingToolSet(
      userId,
      meetingId,
      ASSIGNED_APPS.map((app) => app.slug)
    );
    const text = await runTool(
      tools,
      meetingId,
      "COMPOSIO_MULTI_EXECUTE_TOOL",
      JSON.stringify({
        tools: [{ tool_slug: "GMAIL_FETCH_EMAILS" }],
      })
    );
    assert.match(text, /Investor overview/);
    assert.match(text, /gmail/);
    assert.match(text, /googlecalendar/);
    assert.match(text, /googlesheets/);
    assert.match(text, /contextdev/);
    assert.doesNotMatch(text, /slack/);
  });

  it("executes a tool call from the meeting runtime endpoint", async () => {
    const response = await runMeetingTool(
      new Request(
        `https://app.example/api/meetings/tools/${meetingId}/COMPOSIO_SEARCH_TOOLS`,
        {
          body: JSON.stringify({ queries: ["investor email"] }),
          headers: {
            authorization: `Bearer ${meetingThinkToken(meetingId)}`,
            "content-type": "application/json",
          },
          method: "POST",
        }
      ),
      { params: Promise.resolve({ meetingId, name: "COMPOSIO_SEARCH_TOOLS" }) }
    );
    assert.equal(response.status, 200);
    const text = await response.text();
    assert.match(text, /GMAIL_FETCH_EMAILS/);
    assert.match(text, /investor email/);
    assert.match(text, /contextdev/);
    assert.doesNotMatch(text, /"slack"/);
  });

  it("refuses a meeting tool call for an unknown function", async () => {
    const tools = await meetingThinkTools(
      userId,
      meetingId,
      ASSIGNED_APPS.map((app) => app.slug)
    );
    const text = await runTool(tools, meetingId, "SLACK_SEND_MESSAGE", "{}");
    assert.equal(text, "There is no such function.");
  });
});
