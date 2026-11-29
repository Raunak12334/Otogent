import { Suspense } from "react";
import { ErrorBoundary } from "react-error-boundary";
import {
  AgentsError,
  AgentsList,
  AgentsLoading,
} from "@/features/agents/components/agent-list";
import { prefetchAgents } from "@/features/agents/server/prefetch";
import { requireAuth } from "@/lib/auth-utils";
import { HydrateClient } from "@/trpc/server";

export default async function AgentsPage() {
  await requireAuth();
  prefetchAgents();

  return (
    <HydrateClient>
      <ErrorBoundary fallback={<AgentsError />}>
        <Suspense fallback={<AgentsLoading />}>
          <AgentsList />
        </Suspense>
      </ErrorBoundary>
    </HydrateClient>
  );
}
