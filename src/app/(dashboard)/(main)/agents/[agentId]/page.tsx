import { Suspense } from "react";
import { ErrorBoundary } from "react-error-boundary";
import {
  AgentChatError,
  AgentChatLoading,
  AgentChatView,
} from "@/features/agents/components/agent-chat";
import { prefetchAgent } from "@/features/agents/server/prefetch";
import { requireAuth } from "@/lib/auth-utils";
import { HydrateClient } from "@/trpc/server";

type Props = {
  params: Promise<{ agentId: string }>;
};

export default async function AgentChatPage({ params }: Props) {
  await requireAuth();
  const { agentId } = await params;
  prefetchAgent(agentId);

  return (
    <HydrateClient>
      <ErrorBoundary fallback={<AgentChatError />}>
        <Suspense fallback={<AgentChatLoading />}>
          <AgentChatView agentId={agentId} />
        </Suspense>
      </ErrorBoundary>
    </HydrateClient>
  );
}
