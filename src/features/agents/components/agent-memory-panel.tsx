"use client";

import { Brain, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  useDeleteAgentMemory,
  useUpsertAgentMemory,
} from "../hooks/use-agents";

export type AgentMemoryItem = {
  id: string;
  key: string;
  content: string;
  updatedAt: Date | string;
};

type Props = {
  agentId: string;
  memories: AgentMemoryItem[];
};

export function AgentMemoryPanel({ agentId, memories }: Props) {
  const upsert = useUpsertAgentMemory(agentId);
  const remove = useDeleteAgentMemory(agentId);

  const [key, setKey] = useState("");
  const [content, setContent] = useState("");

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!key.trim() || !content.trim()) return;
    upsert.mutate(
      {
        agentId,
        key: key.trim(),
        content: content.trim(),
      },
      {
        onSuccess: () => {
          setKey("");
          setContent("");
        },
      },
    );
  };

  return (
    <div className="flex h-full flex-col gap-4">
      <div className="flex items-center gap-2">
        <Brain className="size-4 text-muted-foreground" />
        <div>
          <h3 className="text-sm font-semibold">Cross-Chat Memory</h3>
          <p className="text-xs text-muted-foreground">
            Facts saved here persist across all chats and workflow runs.
          </p>
        </div>
      </div>

      <form
        onSubmit={handleAdd}
        className="grid gap-2 rounded-lg border bg-card p-3"
      >
        <div className="grid gap-1">
          <Label htmlFor="memory-key" className="text-xs">
            Key
          </Label>
          <Input
            id="memory-key"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="risk_limit"
            className="h-8 text-xs font-mono"
          />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="memory-content" className="text-xs">
            Content
          </Label>
          <Textarea
            id="memory-content"
            rows={2}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Never alert on funding spreads below 0.03%."
            className="text-xs"
          />
        </div>
        <Button
          type="submit"
          size="sm"
          disabled={!key.trim() || !content.trim() || upsert.isPending}
        >
          <Plus className="size-3.5" />
          {upsert.isPending ? "Saving…" : "Save memory"}
        </Button>
      </form>

      <div className="flex-1 space-y-2 overflow-y-auto pr-1">
        {memories.length === 0 ? (
          <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
            No memories saved yet. Ask the agent to remember something or add
            one above.
          </p>
        ) : (
          memories.map((memory) => (
            <div
              key={memory.id}
              className="group flex items-start justify-between gap-2 rounded-lg border bg-card p-3"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setKey(memory.key);
                    setContent(memory.content);
                  }}
                  className="block truncate font-mono text-xs font-medium text-primary hover:underline"
                  title="Click to edit"
                >
                  {memory.key}
                </button>
                <p className="text-xs text-muted-foreground whitespace-pre-wrap break-words">
                  {memory.content}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={`Delete memory ${memory.key}`}
                onClick={() => remove.mutate({ agentId, key: memory.key })}
                disabled={remove.isPending}
              >
                <Trash2 className="size-3.5 text-muted-foreground hover:text-destructive" />
              </Button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
