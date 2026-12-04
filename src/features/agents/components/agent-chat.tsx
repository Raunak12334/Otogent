"use client";

import { useChat } from "@ai-sdk/react";
import { useQueryClient } from "@tanstack/react-query";
import { DefaultChatTransport, type UIMessage } from "ai";
import {
  ArrowLeft,
  Brain,
  Loader2,
  MessageSquarePlus,
  Pencil,
  Send,
  Square,
  Trash2,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ErrorView, LoadingView } from "@/components/entity-components";
import { Bubble, BubbleContent, BubbleGroup } from "@/components/ui/bubble";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useTRPC } from "@/trpc/client";
import {
  useAgentChat,
  useCreateAgentChat,
  useDeleteAgentChat,
  useSuspenseAgent,
} from "../hooks/use-agents";
import { AgentAvatar } from "./agent-avatar";
import { AgentDialog } from "./agent-dialog";
import { AgentMemoryPanel } from "./agent-memory-panel";

export const AgentChatLoading = () => <LoadingView entity="agent" />;
export const AgentChatError = () => (
  <ErrorView message="Couldn't load this agent. Return to Agents and try again." />
);

function renderPart(part: UIMessage["parts"][number], idx: number) {
  if (part.type === "text") {
    return (
      <div key={idx} className="whitespace-pre-wrap break-words">
        {part.text}
      </div>
    );
  }

  if (part.type.startsWith("tool-") || part.type === "dynamic-tool") {
    const toolName =
      part.type === "dynamic-tool"
        ? part.toolName
        : part.type.replace(/^tool-/, "");
    const state = "state" in part ? String(part.state) : "";
    const isRunning =
      state === "input-streaming" || state === "input-available";

    return (
      <div
        key={idx}
        className="my-1 inline-flex items-center gap-1.5 rounded-md border bg-background/60 px-2 py-1 font-mono text-[11px] text-muted-foreground"
      >
        {isRunning ? (
          <Loader2 className="size-3 animate-spin" />
        ) : (
          <Wrench className="size-3" />
        )}
        <span>{toolName}</span>
        {state === "output-error" ? (
          <span className="text-destructive">(error)</span>
        ) : null}
      </div>
    );
  }

  return null;
}

export function AgentChatView({ agentId }: { agentId: string }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const { data: agent } = useSuspenseAgent(agentId);
  const createChat = useCreateAgentChat(agentId);
  const deleteChat = useDeleteAgentChat(agentId);

  const [activeChatId, setActiveChatId] = useState<string | null>(
    agent.chats[0]?.id ?? null,
  );
  const [input, setInput] = useState("");
  const [editOpen, setEditOpen] = useState(false);

  const { data: chatDetail, isLoading: isLoadingChat } = useAgentChat(
    agentId,
    activeChatId,
  );

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: `/api/agents/${agentId}/chat`,
      }),
    [agentId],
  );

  const { messages, setMessages, sendMessage, status, stop, error } = useChat({
    id: agentId,
    transport,
    onFinish: () => {
      queryClient.invalidateQueries(
        trpc.agents.getOne.queryFilter({ id: agentId }),
      );
      if (activeChatId) {
        queryClient.invalidateQueries(
          trpc.agents.getChat.queryFilter({
            agentId,
            chatId: activeChatId,
          }),
        );
      }
    },
    onError: (err) => {
      toast.error(err.message || "Failed to get response from agent");
    },
  });

  // Hydrate persisted messages whenever the selected chat finishes loading
  const hydratedChatRef = useRef<string | null>(null);
  useEffect(() => {
    if (!activeChatId) {
      hydratedChatRef.current = null;
      setMessages([]);
      return;
    }
    if (
      chatDetail &&
      chatDetail.id === activeChatId &&
      hydratedChatRef.current !== activeChatId
    ) {
      hydratedChatRef.current = activeChatId;
      setMessages(
        chatDetail.messages.map(
          (m: { id: string; role: string; parts: unknown }) => ({
            id: m.id,
            role: m.role as UIMessage["role"],
            parts: (Array.isArray(m.parts)
              ? m.parts
              : []) as UIMessage["parts"],
          }),
        ),
      );
    }
  }, [activeChatId, chatDetail, setMessages]);

  const bottomRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (messages.length > 0 || status === "streaming") {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, status]);

  const isStreaming = status === "submitted" || status === "streaming";

  const handleNewChat = async () => {
    const created = await createChat.mutateAsync({ agentId });
    hydratedChatRef.current = created.id;
    setActiveChatId(created.id);
    setMessages([]);
  };

  const handleDeleteChat = (chatId: string) => {
    deleteChat.mutate(
      { chatId },
      {
        onSuccess: () => {
          if (activeChatId === chatId) {
            const next = agent.chats.find((c) => c.id !== chatId);
            hydratedChatRef.current = null;
            setActiveChatId(next?.id ?? null);
            setMessages([]);
          }
        },
      },
    );
  };

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed || isStreaming) return;

    let targetChatId = activeChatId;
    if (!targetChatId) {
      const created = await createChat.mutateAsync({
        agentId,
        title: trimmed.slice(0, 60),
      });
      targetChatId = created.id;
      hydratedChatRef.current = created.id;
      setActiveChatId(created.id);
    }

    setInput("");
    await sendMessage({ text: trimmed }, { body: { chatId: targetChatId } });
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col overflow-hidden">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-3 border-b px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <Button asChild variant="ghost" size="icon-sm">
            <Link href="/agents" aria-label="Back to agents">
              <ArrowLeft className="size-4" />
            </Link>
          </Button>
          <AgentAvatar seed={agent.avatarSeed} name={agent.name} size={40} />
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold">{agent.name}</h1>
            <p className="truncate text-xs text-muted-foreground">
              {agent.role || "AI Agent"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" size="sm">
                <Brain className="size-4" />
                Memory ({agent.memories.length})
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-full sm:max-w-md">
              <SheetHeader>
                <SheetTitle>{agent.name} Memory</SheetTitle>
              </SheetHeader>
              <div className="mt-4 h-[calc(100vh-8rem)]">
                <AgentMemoryPanel
                  agentId={agent.id}
                  memories={agent.memories}
                />
              </div>
            </SheetContent>
          </Sheet>

          <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
            <Pencil className="size-4" />
            Edit
          </Button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Chat History Sidebar */}
        <aside className="hidden w-64 shrink-0 flex-col border-r bg-muted/20 md:flex">
          <div className="p-3">
            <Button
              type="button"
              className="w-full justify-start"
              size="sm"
              onClick={handleNewChat}
              disabled={createChat.isPending}
            >
              <MessageSquarePlus className="size-4" />
              New Chat
            </Button>
          </div>

          <div className="flex-1 space-y-1 overflow-y-auto px-2 pb-4">
            {agent.chats.length === 0 ? (
              <p className="px-2 py-4 text-center text-xs text-muted-foreground">
                No previous chats yet.
              </p>
            ) : (
              agent.chats.map((chat) => (
                <div
                  key={chat.id}
                  className={cn(
                    "group flex items-center justify-between rounded-md px-2.5 py-2 text-xs transition-colors",
                    activeChatId === chat.id
                      ? "bg-muted font-medium text-foreground"
                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => {
                      hydratedChatRef.current = null;
                      setActiveChatId(chat.id);
                    }}
                    className="min-w-0 flex-1 truncate text-left"
                  >
                    {chat.title}
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete chat ${chat.title}`}
                    onClick={() => handleDeleteChat(chat.id)}
                    className="ml-2 opacity-0 transition-opacity group-hover:opacity-100 hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </aside>

        {/* Conversation Area */}
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="flex-1 overflow-y-auto p-4 md:p-6">
            {isLoadingChat && activeChatId ? (
              <div className="flex h-full items-center justify-center">
                <Loader2 className="size-5 animate-spin text-muted-foreground" />
              </div>
            ) : messages.length === 0 ? (
              <div className="mx-auto flex h-full max-w-md flex-col items-center justify-center text-center">
                <AgentAvatar
                  seed={agent.avatarSeed}
                  name={agent.name}
                  size={64}
                />
                <h2 className="mt-4 text-lg font-semibold">
                  Chat with {agent.name}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {agent.role || agent.instructions.slice(0, 140)}
                </p>
              </div>
            ) : (
              <BubbleGroup className="mx-auto max-w-3xl gap-4">
                {messages.map((message) => {
                  const isUser = message.role === "user";
                  return (
                    <Bubble
                      key={message.id}
                      align={isUser ? "end" : "start"}
                      variant={isUser ? "default" : "muted"}
                    >
                      <BubbleContent>
                        {message.parts.map((part, i) => renderPart(part, i))}
                      </BubbleContent>
                    </Bubble>
                  );
                })}
                {isStreaming &&
                messages[messages.length - 1]?.role === "user" ? (
                  <Bubble align="start" variant="muted">
                    <BubbleContent className="flex items-center gap-2 text-muted-foreground">
                      <Loader2 className="size-3.5 animate-spin" />
                      <span>Thinking…</span>
                    </BubbleContent>
                  </Bubble>
                ) : null}
                <div ref={bottomRef} />
              </BubbleGroup>
            )}
          </div>

          {error ? (
            <div className="mx-auto mb-2 w-full max-w-3xl px-4">
              <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive break-words [overflow-wrap:anywhere]">
                {error.message}
              </p>
            </div>
          ) : null}

          {/* Composer */}
          <div className="border-t bg-background p-4">
            <div className="mx-auto flex max-w-3xl items-end gap-2">
              <Textarea
                rows={2}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder={`Message ${agent.name}… (Shift+Enter for new line)`}
                className="min-h-[56px] resize-none"
              />
              {isStreaming ? (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => stop()}
                  aria-label="Stop response"
                >
                  <Square className="size-4" />
                </Button>
              ) : (
                <Button
                  type="button"
                  size="icon"
                  onClick={() => void handleSend()}
                  disabled={!input.trim()}
                  aria-label="Send message"
                >
                  <Send className="size-4" />
                </Button>
              )}
            </div>
          </div>
        </main>
      </div>

      <AgentDialog open={editOpen} onOpenChange={setEditOpen} agent={agent} />
    </div>
  );
}
