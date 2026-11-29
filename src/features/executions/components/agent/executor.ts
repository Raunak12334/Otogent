import { generateText, stepCountIs } from "ai";
import Handlebars from "handlebars";
import { NonRetriableError } from "inngest";
import { buildAgentSystemPrompt } from "@/features/agents/lib/agent-prompt";
import { createAgentTools } from "@/features/agents/lib/agent-tools";
import { resolveAgentModel } from "@/features/agents/lib/resolve-model";
import type { NodeExecutor } from "@/features/executions/types";
import { agentChannel } from "@/inngest/channels/agent";
import prisma from "@/lib/db";

export type AgentNodeData = {
  variableName?: string;
  agentId?: string;
  agentName?: string;
  userPrompt?: string;
  enableTools?: boolean;
};

export const agentExecutor: NodeExecutor<AgentNodeData> = async ({
  data,
  nodeId,
  context,
  step,
}) => {
  await step.realtime.publish(
    `publish-loading-${nodeId}`,
    agentChannel.status,
    {
      nodeId,
      status: "loading",
    },
  );

  try {
    const result = await step.run(
      `agent-${data.variableName || nodeId}`,
      async () => {
        if (!data.variableName) {
          throw new NonRetriableError(
            "Agent node: Variable name not configured",
          );
        }

        if (!data.agentId) {
          throw new NonRetriableError("Agent node: No agent selected");
        }

        if (!data.userPrompt) {
          throw new NonRetriableError("Agent node: User prompt not configured");
        }

        const userId =
          typeof context.__userId === "string" ? context.__userId : "";

        const agent = await prisma.agent.findFirst({
          where: {
            id: data.agentId,
            ...(userId ? { userId } : {}),
          },
          include: {
            memories: {
              orderBy: { updatedAt: "desc" },
            },
          },
        });

        if (!agent) {
          throw new NonRetriableError("Agent node: Selected agent not found");
        }

        const model = await resolveAgentModel({
          provider: agent.provider,
          model: agent.model,
          credentialId: agent.credentialId,
          userId: agent.userId,
        });

        const prompt = Handlebars.compile(data.userPrompt)(context);
        const enableTools = data.enableTools !== false;
        const system = buildAgentSystemPrompt(agent, agent.memories, {
          includeToolGuidance: enableTools,
        });

        const response = await generateText({
          model,
          system,
          prompt,
          ...(enableTools
            ? {
                tools: createAgentTools({
                  agentId: agent.id,
                  userId: agent.userId,
                }),
                stopWhen: stepCountIs(5),
              }
            : {}),
        });

        return {
          ...context,
          [data.variableName]: {
            text: response.text,
            agentId: agent.id,
            agentName: agent.name,
            finishReason: response.finishReason,
            usage: response.usage,
          },
        };
      },
    );

    await step.realtime.publish(
      `publish-success-${nodeId}`,
      agentChannel.status,
      {
        nodeId,
        status: "success",
      },
    );

    return result;
  } catch (error) {
    await step.realtime.publish(
      `publish-error-${nodeId}`,
      agentChannel.status,
      {
        nodeId,
        status: "error",
      },
    );
    throw error;
  }
};
