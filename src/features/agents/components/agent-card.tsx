"use client";

import {
  Brain,
  Copy,
  MessageSquare,
  MoreVertical,
  Pencil,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AgentAvatar } from "./agent-avatar";

export type AgentItem = {
  id: string;
  name: string;
  role: string;
  instructions: string;
  provider: "OPENAI" | "ANTHROPIC" | "GEMINI";
  model: string;
  avatarSeed: string;
  credentialId?: string | null;
  credential?: {
    id: string;
    name: string;
    type: string;
  } | null;
  _count?: {
    memories: number;
    chats: number;
  };
};

type Props = {
  agent: AgentItem;
  onEdit: (agent: AgentItem) => void;
  onDelete: (agent: AgentItem) => void;
  /** Set when the chat page exists, e.g. `/agents/${id}`. The Chat button is hidden without it. */
  chatHref?: string;
};

export function AgentCard({ agent, onEdit, onDelete, chatHref }: Props) {
  const copyId = async () => {
    await navigator.clipboard.writeText(agent.id);
    toast.success("Agent ID copied");
  };

  const memoryCount = agent._count?.memories ?? 0;

  return (
    <Card className="justify-between">
      <CardHeader>
        <div className="flex min-w-0 items-center gap-3">
          <AgentAvatar seed={agent.avatarSeed} name={agent.name} />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <CardTitle className="truncate">{agent.name}</CardTitle>
            <CardDescription className="truncate">
              {agent.role || "No role set"}
            </CardDescription>
          </div>
        </div>
        <CardAction>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Actions for ${agent.name}`}
              >
                <MoreVertical />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuGroup>
                <DropdownMenuItem onClick={() => onEdit(agent)}>
                  <Pencil />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem
                  variant="destructive"
                  onClick={() => onDelete(agent)}
                >
                  <Trash2 />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </CardAction>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-3">
        <p className="line-clamp-3 text-sm text-muted-foreground">
          {agent.instructions}
        </p>

        {memoryCount > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="outline">
              <Brain data-icon="inline-start" />
              {memoryCount} {memoryCount === 1 ? "memory" : "memories"}
            </Badge>
          </div>
        ) : null}
      </CardContent>

      <CardFooter className="justify-between">
        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={copyId}
          title="Copy agent ID"
          className="font-mono text-muted-foreground"
        >
          <Copy data-icon="inline-start" />
          {agent.id.slice(0, 8)}…
        </Button>
        {chatHref ? (
          <Button asChild variant="ghost" size="sm">
            <Link href={chatHref}>
              <MessageSquare data-icon="inline-start" />
              Chat
            </Link>
          </Button>
        ) : null}
      </CardFooter>
    </Card>
  );
}
