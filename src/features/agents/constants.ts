import type { AgentProvider } from "@/generated/prisma/enums";

export const AGENT_PROVIDERS = [
  { value: "OPENAI", label: "OpenAI" },
  { value: "ANTHROPIC", label: "Anthropic" },
  { value: "GEMINI", label: "Google Gemini" },
] as const satisfies ReadonlyArray<{ value: AgentProvider; label: string }>;

export const AGENT_MODELS_BY_PROVIDER: Record<
  AgentProvider,
  ReadonlyArray<{ value: string; label: string }>
> = {
  OPENAI: [
    { value: "gpt-4o-mini", label: "GPT-4o Mini (Fast & Cheap)" },
    { value: "gpt-4o", label: "GPT-4o (Omni)" },
    { value: "o3-mini", label: "o3-mini (Fast Reasoning)" },
    { value: "o1", label: "o1 (High Reasoning)" },
    { value: "gpt-4-turbo", label: "GPT-4 Turbo" },
  ],
  ANTHROPIC: [
    {
      value: "claude-3-5-sonnet-latest",
      label: "Claude 3.5 Sonnet (Most Capable)",
    },
    {
      value: "claude-3-5-haiku-latest",
      label: "Claude 3.5 Haiku (Fast & Efficient)",
    },
    {
      value: "claude-3-opus-latest",
      label: "Claude 3 Opus (Complex Analysis)",
    },
    { value: "claude-3-haiku-20240307", label: "Claude 3 Haiku" },
  ],
  GEMINI: [
    {
      value: "gemini-3.5-flash",
      label: "Gemini 3.5 Flash (Fast & Capable)",
    },
    {
      value: "gemini-3.5-flash-lite",
      label: "Gemini 3.5 Flash Lite (Fast & Reliable)",
    },
    {
      value: "gemini-3.8-flash",
      label: "Gemini 3.8 Flash (Latest)",
    },
    { value: "gemini-2.5-pro", label: "Gemini 2.5 Pro (Deep Reasoning)" },
  ],
};

export const DEFAULT_MODEL_BY_PROVIDER: Record<AgentProvider, string> = {
  OPENAI: "gpt-4o-mini",
  ANTHROPIC: "claude-3-5-sonnet-latest",
  GEMINI: "gemini-3.5-flash",
};

export const FREE_AGENT_LIMIT = 1;
