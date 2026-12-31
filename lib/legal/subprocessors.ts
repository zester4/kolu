export type Subprocessor = {
  data: string;
  location: string;
  name: string;
  purpose: string;
};

// Keep this list aligned with the live architecture. Optional providers apply
// only when the matching feature or customer connection is enabled.
export const SUBPROCESSORS: Subprocessor[] = [
  {
    data: "Application traffic, uploaded files, voice audio, analytics events, and model requests routed through the AI Gateway.",
    location: "United States and other regions where Vercel operates.",
    name: "Vercel",
    purpose:
      "Web hosting, edge and serverless compute, Blob storage, Vercel Analytics, and AI Gateway.",
  },
  {
    data: "Background job payloads, voice-bridge traffic, and the production secrets those workers need.",
    location: "United States and other regions where Railway operates.",
    name: "Railway",
    purpose: "Background worker hosting and the live voice bridge.",
  },
  {
    data: "Account records, workspace content, chats, usage, and other application data stored in PostgreSQL.",
    location: "The Neon region chosen for the production database.",
    name: "Neon",
    purpose: "Managed PostgreSQL database.",
  },
  {
    data: "Channel session state, cache entries, and background job or workflow payloads.",
    location: "United States and other regions where Upstash operates.",
    name: "Upstash",
    purpose:
      "Redis cache and state, plus QStash delivery for background jobs and workflows.",
  },
  {
    data: "Prompts, conversation context, and other content needed to generate a response. Inference only; Yed does not permit these providers to train on customer data.",
    location:
      "United States and other regions where each model provider operates.",
    name: "AI model providers via Vercel AI Gateway",
    purpose:
      "Model inference for chat, unattended work, and decisions. Providers include OpenAI, Anthropic, Google, xAI, DeepSeek, Mistral, NVIDIA, Moonshot, Meta, and TypeSafe Jev.",
  },
  {
    data: "OAuth tokens and the app data needed to search, read, or act in a connected account.",
    location: "United States and other regions where Composio operates.",
    name: "Composio",
    purpose: "Third-party app OAuth connections and tool execution.",
  },
  {
    data: "Meeting audio, video, transcripts, chat, participant events, screenshare frames, and calendar connection tokens when calendar connect is enabled.",
    location: "United States (Recall default region us-west-2) unless changed.",
    name: "Recall.ai",
    purpose:
      "Meeting bot attendance, recording, transcription, and Calendar V2.",
  },
  {
    data: "Call and meeting audio, transcripts, and synthesized speech.",
    location: "United States and other regions where Deepgram operates.",
    name: "Deepgram",
    purpose: "Real-time speech-to-text and voice synthesis.",
  },
  {
    data: "Phone numbers, call metadata, call audio, and related telephony records.",
    location: "United States and other regions where Twilio operates.",
    name: "Twilio",
    purpose: "Telephony and outbound or inbound voice calls.",
  },
  {
    data: "Billing contact details, subscription status, invoices, and usage meters. Payment card details stay with Polar.",
    location: "Regions where Polar operates as merchant of record.",
    name: "Polar",
    purpose:
      "Merchant of record for subscriptions, usage billing, and credits.",
  },
  {
    data: "Recipient email address and the content of confirmation, reset, invite, and other service messages.",
    location: "United States and other regions where Resend operates.",
    name: "Resend",
    purpose: "Transactional email delivery.",
  },
  {
    data: "Workspace files, terminal sessions, and other content placed on the agent's computer.",
    location: "Regions where Daytona hosts sandbox environments.",
    name: "Daytona",
    purpose: "Isolated sandbox execution environments for the agent computer.",
  },
  {
    data: "Search terms, lookup inputs, and the catalog results returned for lead finding and enrichment.",
    location: "Regions where Treg and Monid operate.",
    name: "Treg (Forge) and Monid (Reach)",
    purpose:
      "Optional third-party data and API catalog lookups when those catalogs are enabled.",
  },
  {
    data: "Messages, attachments, and channel identifiers the customer chooses to connect.",
    location: "Regions where each messaging provider operates.",
    name: "Photon, Meta, Slack, and Telegram",
    purpose:
      "Optional connected messaging channels (iMessage, WhatsApp, Slack, Telegram) when the customer enables them.",
  },
  {
    data: "Pages visited, form fields, and purchase flows the agent runs in the browser.",
    location: "Regions where the browser provider operates.",
    name: "chuskybrowser",
    purpose:
      "Optional browser automation and purchase tools when a browser provider key is set.",
  },
];
