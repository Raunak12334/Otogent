"use server";

import { getSubscriptionToken, type Realtime } from "inngest/realtime";
import { AGENT_CHANNEL_NAME } from "@/inngest/channels/agent";
import { inngest } from "@/inngest/client";

export type AgentToken = Realtime.Subscribe.Token<
  typeof AGENT_CHANNEL_NAME,
  string[]
>;

export async function fetchAgentRealtimeToken(): Promise<AgentToken> {
  const token = await getSubscriptionToken(inngest, {
    channel: AGENT_CHANNEL_NAME,
    topics: ["status"],
  });

  return token;
}
