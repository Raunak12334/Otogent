import { TRPCError } from "@trpc/server";
import { z } from "zod";
import type { AgentProvider } from "@/generated/prisma/enums";
import prisma from "@/lib/db";
import { polarClient } from "@/lib/polar";
import { createTRPCRouter, protectedProcedure } from "@/trpc/init";
import { DEFAULT_MODEL_BY_PROVIDER, FREE_AGENT_LIMIT } from "../constants";

const MAX_AGENT_MEMORIES = 50;

const agentFields = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  role: z.string().trim().max(80).default(""),
  instructions: z.string().trim().min(1, "Instructions are required").max(8000),
  provider: z.enum(["OPENAI", "ANTHROPIC", "GEMINI"]).default("GEMINI"),
  model: z
    .string()
    .min(1, "Model is required")
    .default(DEFAULT_MODEL_BY_PROVIDER.GEMINI),
  credentialId: z.string().nullable().optional(),
  // Optional: the DB generates one on create; the dialog's "Shuffle" sends a new one.
  avatarSeed: z.string().min(1).max(100).optional(),
});

async function validateOwnedCredential(
  credentialId: string | null | undefined,
  provider: AgentProvider,
  userId: string,
): Promise<string | null> {
  if (!credentialId) return null;

  const credential = await prisma.credential.findFirst({
    where: { id: credentialId, userId },
    select: { id: true, type: true },
  });

  if (!credential) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Selected credential not found",
    });
  }

  if (credential.type !== provider) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `Selected credential (${credential.type}) does not match provider (${provider})`,
    });
  }

  return credential.id;
}

async function assertCanCreateAgent(userId: string) {
  const count = await prisma.agent.count({ where: { userId } });
  if (count < FREE_AGENT_LIMIT) return;

  const customer = await polarClient.customers.getStateExternal({
    externalId: userId,
  });

  if (
    !customer.activeSubscriptions ||
    customer.activeSubscriptions.length === 0
  ) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: `Free plan allows up to ${FREE_AGENT_LIMIT} agent. Upgrade to Pro for unlimited agents.`,
    });
  }
}

export const agentsRouter = createTRPCRouter({
  list: protectedProcedure
    .input(z.object({ search: z.string().optional() }).optional())
    .query(({ ctx, input }) => {
      const search = input?.search?.trim();
      return prisma.agent.findMany({
        where: {
          userId: ctx.auth.user.id,
          ...(search
            ? {
                OR: [
                  { name: { contains: search, mode: "insensitive" } },
                  { role: { contains: search, mode: "insensitive" } },
                  { model: { contains: search, mode: "insensitive" } },
                ],
              }
            : {}),
        },
        include: {
          credential: {
            select: { id: true, name: true, type: true },
          },
          _count: {
            select: { memories: true, chats: true },
          },
        },
        orderBy: { createdAt: "asc" },
      });
    }),

  getOne: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const agent = await prisma.agent.findFirst({
        where: { id: input.id, userId: ctx.auth.user.id },
        include: {
          credential: {
            select: { id: true, name: true, type: true },
          },
          memories: {
            orderBy: { updatedAt: "desc" },
          },
          chats: {
            orderBy: { updatedAt: "desc" },
            include: {
              _count: {
                select: { messages: true },
              },
            },
          },
        },
      });

      if (!agent) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Agent not found",
        });
      }

      return agent;
    }),

  create: protectedProcedure
    .input(agentFields)
    .mutation(async ({ ctx, input }) => {
      await assertCanCreateAgent(ctx.auth.user.id);
      const credentialId = await validateOwnedCredential(
        input.credentialId,
        input.provider,
        ctx.auth.user.id,
      );

      return prisma.agent.create({
        data: {
          ...input,
          credentialId,
          userId: ctx.auth.user.id,
        },
      });
    }),

  update: protectedProcedure
    .input(agentFields.extend({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      const credentialId = await validateOwnedCredential(
        data.credentialId,
        data.provider,
        ctx.auth.user.id,
      );

      // updateMany + userId = ownership check built into the query
      const updated = await prisma.agent.updateMany({
        where: { id, userId: ctx.auth.user.id },
        data: {
          ...data,
          credentialId,
        },
      });

      if (updated.count === 0) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Agent not found",
        });
      }

      return { id };
    }),

  remove: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await prisma.agent.deleteMany({
        where: { id: input.id, userId: ctx.auth.user.id },
      });
      return { id: input.id };
    }),

  getChat: protectedProcedure
    .input(z.object({ agentId: z.string(), chatId: z.string() }))
    .query(async ({ ctx, input }) => {
      const chat = await prisma.agentChat.findFirst({
        where: {
          id: input.chatId,
          agentId: input.agentId,
          userId: ctx.auth.user.id,
        },
        include: {
          messages: {
            orderBy: { createdAt: "asc" },
          },
        },
      });

      if (!chat) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Chat not found",
        });
      }

      return chat;
    }),

  createChat: protectedProcedure
    .input(
      z.object({
        agentId: z.string(),
        title: z.string().trim().min(1).max(120).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const agent = await prisma.agent.findFirst({
        where: { id: input.agentId, userId: ctx.auth.user.id },
        select: { id: true },
      });

      if (!agent) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Agent not found",
        });
      }

      return prisma.agentChat.create({
        data: {
          agentId: agent.id,
          userId: ctx.auth.user.id,
          title: input.title ?? "New Chat",
        },
      });
    }),

  deleteChat: protectedProcedure
    .input(z.object({ chatId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await prisma.agentChat.deleteMany({
        where: { id: input.chatId, userId: ctx.auth.user.id },
      });
      return { id: input.chatId };
    }),

  upsertMemory: protectedProcedure
    .input(
      z.object({
        agentId: z.string(),
        key: z.string().trim().min(1, "Key is required").max(80),
        content: z.string().trim().min(1, "Content is required").max(2000),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const agent = await prisma.agent.findFirst({
        where: { id: input.agentId, userId: ctx.auth.user.id },
        select: { id: true },
      });

      if (!agent) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Agent not found",
        });
      }

      const existing = await prisma.agentMemory.findUnique({
        where: {
          agentId_key: { agentId: agent.id, key: input.key },
        },
        select: { id: true },
      });

      if (!existing) {
        const count = await prisma.agentMemory.count({
          where: { agentId: agent.id },
        });
        if (count >= MAX_AGENT_MEMORIES) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `Maximum of ${MAX_AGENT_MEMORIES} memories reached for this agent.`,
          });
        }
      }

      return prisma.agentMemory.upsert({
        where: {
          agentId_key: { agentId: agent.id, key: input.key },
        },
        create: {
          agentId: agent.id,
          key: input.key,
          content: input.content,
        },
        update: {
          content: input.content,
        },
      });
    }),

  deleteMemory: protectedProcedure
    .input(
      z.object({
        agentId: z.string(),
        key: z.string().trim().min(1).max(80),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const agent = await prisma.agent.findFirst({
        where: { id: input.agentId, userId: ctx.auth.user.id },
        select: { id: true },
      });

      if (!agent) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Agent not found",
        });
      }

      await prisma.agentMemory.deleteMany({
        where: { agentId: agent.id, key: input.key },
      });

      return { key: input.key };
    }),
});
