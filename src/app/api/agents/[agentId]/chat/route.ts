import {
  convertToModelMessages,
  stepCountIs,
  streamText,
  type UIMessage,
} from "ai";
import { headers } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { buildAgentSystemPrompt } from "@/features/agents/lib/agent-prompt";
import { createAgentTools } from "@/features/agents/lib/agent-tools";
import { resolveAgentModel } from "@/features/agents/lib/resolve-model";
import type { Prisma } from "@/generated/prisma/client";
import { auth } from "@/lib/auth";
import prisma from "@/lib/db";

function extractUserText(message: UIMessage | undefined): string {
  if (!message || !Array.isArray(message.parts)) return "";
  return message.parts
    .filter(
      (part): part is { type: "text"; text: string } => part.type === "text",
    )
    .map((part) => part.text)
    .join(" ")
    .trim();
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ agentId: string }> },
) {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { agentId } = await context.params;
    const body = (await request.json()) as {
      chatId?: string;
      messages?: UIMessage[];
    };

    const messages = Array.isArray(body.messages) ? body.messages : [];
    if (messages.length === 0) {
      return NextResponse.json(
        { error: "At least one message is required" },
        { status: 400 },
      );
    }

    const agent = await prisma.agent.findFirst({
      where: { id: agentId, userId: session.user.id },
      include: {
        memories: {
          orderBy: { updatedAt: "desc" },
        },
      },
    });

    if (!agent) {
      return NextResponse.json({ error: "Agent not found" }, { status: 404 });
    }

    const lastMessage = messages[messages.length - 1];
    const firstText = extractUserText(
      messages.find((m) => m.role === "user") ?? lastMessage,
    );
    const derivedTitle = firstText ? firstText.slice(0, 60) : "New Chat";

    let chat = body.chatId
      ? await prisma.agentChat.findFirst({
          where: {
            id: body.chatId,
            agentId: agent.id,
            userId: session.user.id,
          },
        })
      : null;

    if (body.chatId && !chat) {
      return NextResponse.json({ error: "Chat not found" }, { status: 404 });
    }

    if (!chat) {
      chat = await prisma.agentChat.create({
        data: {
          agentId: agent.id,
          userId: session.user.id,
          title: derivedTitle,
        },
      });
    } else if (chat.title === "New Chat" && derivedTitle !== "New Chat") {
      await prisma.agentChat.update({
        where: { id: chat.id },
        data: { title: derivedTitle },
      });
    }

    if (lastMessage?.role === "user") {
      const parts = lastMessage.parts as unknown as Prisma.InputJsonValue;
      if (lastMessage.id) {
        await prisma.agentMessage.upsert({
          where: { id: lastMessage.id },
          create: {
            id: lastMessage.id,
            chatId: chat.id,
            role: "user",
            parts,
          },
          update: {},
        });
      } else {
        await prisma.agentMessage.create({
          data: {
            chatId: chat.id,
            role: "user",
            parts,
          },
        });
      }
    }

    const model = await resolveAgentModel({
      provider: agent.provider,
      model: agent.model,
      credentialId: agent.credentialId,
      userId: session.user.id,
    });

    const system = buildAgentSystemPrompt(agent, agent.memories);
    const tools = createAgentTools({
      agentId: agent.id,
      userId: session.user.id,
    });

    const result = streamText({
      model,
      system,
      messages: await convertToModelMessages(messages),
      tools,
      stopWhen: stepCountIs(8),
      maxRetries: 1,
      abortSignal: AbortSignal.any([
        request.signal,
        AbortSignal.timeout(45_000),
      ]),
    });

    return result.toUIMessageStreamResponse({
      originalMessages: messages,
      headers: {
        "X-Agent-Chat-Id": chat.id,
      },
      onError: (err) => {
        console.error("Agent chat stream error:", err);
        return err instanceof Error ? err.message : "Agent response failed";
      },
      onFinish: async ({ responseMessage }) => {
        const parts = responseMessage.parts as unknown as Prisma.InputJsonValue;
        if (responseMessage.id) {
          await prisma.agentMessage.upsert({
            where: { id: responseMessage.id },
            create: {
              id: responseMessage.id,
              chatId: chat.id,
              role: "assistant",
              parts,
            },
            update: { parts },
          });
        } else {
          await prisma.agentMessage.create({
            data: {
              chatId: chat.id,
              role: "assistant",
              parts,
            },
          });
        }

        await prisma.agentChat.update({
          where: { id: chat.id },
          data: { updatedAt: new Date() },
        });
      },
    });
  } catch (error) {
    console.error("Agent chat error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to run agent chat";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
