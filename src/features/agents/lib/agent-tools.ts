import "server-only";

import { tool } from "ai";
import { z } from "zod";
import { sendWorkflowExecution } from "@/inngest/utils";
import prisma from "@/lib/db";

const MAX_AGENT_MEMORIES = 50;

export function createAgentTools(params: { agentId: string; userId: string }) {
  const { agentId, userId } = params;

  return {
    saveMemory: tool({
      description:
        "Save or update a durable fact, user preference, or rule in cross-chat memory for this agent.",
      inputSchema: z.object({
        key: z
          .string()
          .trim()
          .min(1)
          .max(80)
          .describe(
            "Short identifier for the memory (e.g. 'risk_limit', 'output_format').",
          ),
        content: z
          .string()
          .trim()
          .min(1)
          .max(2000)
          .describe("The fact or rule to remember across chats."),
      }),
      execute: async ({ key, content }) => {
        const existing = await prisma.agentMemory.findUnique({
          where: { agentId_key: { agentId, key } },
          select: { id: true },
        });

        if (!existing) {
          const count = await prisma.agentMemory.count({ where: { agentId } });
          if (count >= MAX_AGENT_MEMORIES) {
            return {
              saved: false,
              error: `Memory limit (${MAX_AGENT_MEMORIES}) reached. Delete an unused memory first.`,
            };
          }
        }

        const memory = await prisma.agentMemory.upsert({
          where: { agentId_key: { agentId, key } },
          create: { agentId, key, content },
          update: { content },
        });

        return {
          saved: true,
          key: memory.key,
          content: memory.content,
        };
      },
    }),

    deleteMemory: tool({
      description:
        "Remove an outdated or unwanted entry from this agent's cross-chat memory.",
      inputSchema: z.object({
        key: z
          .string()
          .trim()
          .min(1)
          .max(80)
          .describe("The memory key to delete."),
      }),
      execute: async ({ key }) => {
        const deleted = await prisma.agentMemory.deleteMany({
          where: { agentId, key },
        });
        return {
          deleted: deleted.count > 0,
          key,
        };
      },
    }),

    listWorkflows: tool({
      description:
        "List the user's saved Otogent workflows/automations so you can inspect or trigger one.",
      inputSchema: z.object({}),
      execute: async () => {
        const workflows = await prisma.workflow.findMany({
          where: { userId },
          orderBy: { updatedAt: "desc" },
          take: 25,
          select: {
            id: true,
            name: true,
            updatedAt: true,
          },
        });
        return {
          workflows: workflows.map((w) => ({
            id: w.id,
            name: w.name,
            updatedAt: w.updatedAt.toISOString(),
          })),
        };
      },
    }),

    runWorkflow: tool({
      description:
        "Trigger one of the user's saved Otogent workflows with optional JSON input data.",
      inputSchema: z.object({
        workflowId: z
          .string()
          .min(1)
          .describe("The ID of the workflow to trigger."),
        input: z
          .record(z.string(), z.unknown())
          .optional()
          .describe(
            "Optional initial JSON payload passed to the workflow context.",
          ),
      }),
      execute: async ({ workflowId, input }) => {
        const workflow = await prisma.workflow.findFirst({
          where: { id: workflowId, userId },
          select: { id: true, name: true },
        });

        if (!workflow) {
          return {
            triggered: false,
            error: "Workflow not found or does not belong to you.",
          };
        }

        await sendWorkflowExecution({
          workflowId: workflow.id,
          initialData: input ?? {},
        });

        return {
          triggered: true,
          workflowId: workflow.id,
          workflowName: workflow.name,
        };
      },
    }),
  };
}
