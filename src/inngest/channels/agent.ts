import { channel, staticSchema } from "inngest/realtime";

export const AGENT_CHANNEL_NAME = "agent-execution";
export const agentChannel = channel({
  name: AGENT_CHANNEL_NAME,
  topics: {
    status: {
      schema: staticSchema<{
        nodeId: string;
        status: "loading" | "success" | "error";
      }>(),
    },
  },
});
