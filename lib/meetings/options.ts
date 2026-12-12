export const MEETING_MODELS = [
  {
    id: "anthropic/claude-haiku-5.5",
    label: "Claude Haiku 4.5",
    provider: "open_ai",
  },
  {
    id: "anthropic/claude-sonnet-4.6",
    label: "Claude Sonnet 4.6",
    provider: "open_ai",
  },
  {
    id: "anthropic/claude-sonnet-5.5",
    label: "Claude Sonnet 5.5",
    provider: "open_ai",
  },
  {
    id: "deepseek/deepseek-v4.1-flash-1017",
    label: "DeepSeek V4.1 Flash",
    provider: "open_ai",
  },
  {
    id: "google/gemini-3.5-flash-lite",
    label: "Gemini 3.5 Flash Lite",
    provider: "open_ai",
  },
  { id: "openai/gpt-6-luna", label: "GPT-6 Luna", provider: "open_ai" },
  { id: "openai/gpt-6.1-terra", label: "GPT-6.1 Terra", provider: "open_ai" },
  {
    id: "nvidia/nemotron-3.5-super-vl",
    label: "Nemotron 3.5 Super VL",
    provider: "open_ai",
  },
] as const;

export const MEETING_VOICES = [
  {
    detail: "American · Professional and calm",
    id: "flux-alexis-en",
    label: "Alexis",
  },
  {
    detail: "American · Clear and thoughtful",
    id: "flux-hannah-en",
    label: "Hannah",
  },
  {
    detail: "British · Friendly and composed",
    id: "flux-kit-en",
    label: "Kit",
  },
  {
    detail: "American · Deep and confident",
    id: "flux-cliff-en",
    label: "Cliff",
  },
  {
    detail: "American · Warm and professional",
    id: "flux-sienna-en",
    label: "Sienna",
  },
  {
    detail: "American · Friendly and energetic",
    id: "flux-cole-en",
    label: "Cole",
  },
  {
    detail: "American · Intelligent and upbeat",
    id: "flux-brooke-en",
    label: "Brooke",
  },
  {
    detail: "British · Clear and measured",
    id: "flux-colin-en",
    label: "Colin",
  },
  {
    detail: "British · Warm and articulate",
    id: "flux-gemma-en",
    label: "Gemma",
  },
  {
    detail: "American · Bright and conversational",
    id: "flux-haley-en",
    label: "Haley",
  },
  {
    detail: "American · Relaxed and natural",
    id: "flux-miles-en",
    label: "Miles",
  },
] as const;

export type MeetingModelId = (typeof MEETING_MODELS)[number]["id"];
export type MeetingVoiceId = (typeof MEETING_VOICES)[number]["id"];

export function isMeetingModel(value: unknown): value is MeetingModelId {
  return (
    typeof value === "string" &&
    MEETING_MODELS.some((model) => model.id === value)
  );
}

export function isMeetingVoice(value: unknown): value is MeetingVoiceId {
  return (
    typeof value === "string" &&
    MEETING_VOICES.some((voice) => voice.id === value)
  );
}

/**
 * Conservative defaults for Yed's meeting-specific conversational behavior.
 * Recall forwards this provider block to Deepgram's Voice Agent Settings.
 */
export const MEETING_THINK_LIVE_PROVIDER = {
  agent_backchannel_sensitivity: 0.3,
  frustration_max_count: 2,
  presence_check_interval_ms: 8000,
  presence_check_max_count: 1,
  restricted_terms: ["human", "transfer"],
  type: "deepgram",
  version: "v1",
} as const;
