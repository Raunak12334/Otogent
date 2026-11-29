import "server-only";

import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";
import type { AgentProvider } from "@/generated/prisma/enums";
import prisma from "@/lib/db";
import { DEFAULT_MODEL_BY_PROVIDER } from "../constants";

const GEMINI_MODEL_ALIASES: Record<string, string> = {
  "gemini-3.8-flash": "gemini-3.5-flash-lite",
  "gemini-3.6-flash": "gemini-3.5-flash-lite",
  "gemini-2.0-flash": "gemini-3.5-flash-lite",
  "gemini-2.0-flash-lite": "gemini-3.5-flash-lite",
  "gemini-2.5-flash": "gemini-3.5-flash-lite",
  "gemini-2.5-pro": "gemini-2.5-pro-preview-05-06",
};

export function normalizeModelId(
  provider: AgentProvider,
  rawModel?: string,
): string {
  const model = (rawModel || DEFAULT_MODEL_BY_PROVIDER[provider]).trim();
  if (provider === "GEMINI") {
    const cleaned = model.replace(/^models\//, "");
    return GEMINI_MODEL_ALIASES[cleaned] ?? cleaned;
  }
  return model;
}

function getEnvApiKey(provider: AgentProvider): string | undefined {
  let raw: string | undefined;
  switch (provider) {
    case "OPENAI":
      raw = process.env.OPENAI_API_KEY;
      break;
    case "ANTHROPIC":
      raw = process.env.ANTHROPIC_API_KEY;
      break;
    case "GEMINI":
      raw =
        process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY;
      break;
  }
  const trimmed = raw?.trim();
  return trimmed ? trimmed : undefined;
}

const PLATFORM_FALLBACK_ORDER: readonly AgentProvider[] = [
  "GEMINI",
  "OPENAI",
  "ANTHROPIC",
];

export async function resolveAgentModel(params: {
  provider: AgentProvider;
  model: string;
  credentialId: string | null;
  userId: string;
}): Promise<LanguageModel> {
  let activeProvider = params.provider;
  let activeModel = params.model;
  let apiKey: string | undefined;

  if (params.credentialId) {
    const credential = await prisma.credential.findFirst({
      where: {
        id: params.credentialId,
        userId: params.userId,
      },
    });

    if (!credential?.value) {
      throw new Error(
        "The credential linked to this agent was not found or has no API key.",
      );
    }

    if (credential.type !== params.provider) {
      throw new Error(
        `Linked credential type (${credential.type}) does not match agent provider (${params.provider}).`,
      );
    }

    apiKey = credential.value;
  } else {
    apiKey = getEnvApiKey(params.provider);

    if (!apiKey) {
      for (const fallbackProvider of PLATFORM_FALLBACK_ORDER) {
        const fallbackKey = getEnvApiKey(fallbackProvider);
        if (fallbackKey) {
          activeProvider = fallbackProvider;
          activeModel = DEFAULT_MODEL_BY_PROVIDER[fallbackProvider];
          apiKey = fallbackKey;
          break;
        }
      }
    }
  }

  if (!apiKey) {
    throw new Error(
      `No API key configured for ${params.provider}. Link a ${params.provider} credential to this agent or configure a platform API key.`,
    );
  }

  const modelId = normalizeModelId(activeProvider, activeModel);

  switch (activeProvider) {
    case "OPENAI": {
      const openai = createOpenAI({ apiKey });
      return openai(modelId);
    }
    case "ANTHROPIC": {
      const anthropic = createAnthropic({ apiKey });
      return anthropic(modelId);
    }
    case "GEMINI": {
      const google = createGoogleGenerativeAI({ apiKey });
      return google(modelId);
    }
  }
}
