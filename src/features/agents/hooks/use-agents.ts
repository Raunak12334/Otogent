"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { useTRPC } from "@/trpc/client";

export const useAgents = () => {
  const trpc = useTRPC();
  return useSuspenseQuery(trpc.agents.list.queryOptions());
};

export const useSuspenseAgent = (id: string) => {
  const trpc = useTRPC();
  return useSuspenseQuery(trpc.agents.getOne.queryOptions({ id }));
};

export const useAgentChat = (agentId: string, chatId: string | null) => {
  const trpc = useTRPC();
  return useQuery(
    trpc.agents.getChat.queryOptions(
      {
        agentId,
        chatId: chatId ?? "",
      },
      {
        enabled: Boolean(chatId),
      },
    ),
  );
};

const useRefreshAgents = (agentId?: string) => {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries(trpc.agents.list.queryFilter());
    if (agentId) {
      queryClient.invalidateQueries(
        trpc.agents.getOne.queryFilter({ id: agentId }),
      );
    }
  };
};

export const useCreateAgent = () => {
  const trpc = useTRPC();
  const refresh = useRefreshAgents();
  return useMutation(
    trpc.agents.create.mutationOptions({
      onSuccess: (agent) => {
        toast.success(`Agent "${agent.name}" created`);
        refresh();
      },
      onError: (e) => {
        // FORBIDDEN is handled by useUpgradeModal in the caller
        if (e.data?.code !== "FORBIDDEN") {
          toast.error(e.message);
        }
      },
    }),
  );
};

export const useUpdateAgent = () => {
  const trpc = useTRPC();
  const refresh = useRefreshAgents();
  return useMutation(
    trpc.agents.update.mutationOptions({
      onSuccess: (res) => {
        toast.success("Agent saved");
        refresh();
        // Also refresh detail view if mounted
        void res;
      },
      onError: (e) => toast.error(e.message),
    }),
  );
};

export const useRemoveAgent = () => {
  const trpc = useTRPC();
  const refresh = useRefreshAgents();
  return useMutation(
    trpc.agents.remove.mutationOptions({
      onSuccess: () => {
        toast.success("Agent deleted");
        refresh();
      },
      onError: (e) => toast.error(e.message),
    }),
  );
};

export const useCreateAgentChat = (agentId: string) => {
  const trpc = useTRPC();
  const refresh = useRefreshAgents(agentId);
  return useMutation(
    trpc.agents.createChat.mutationOptions({
      onSuccess: () => refresh(),
      onError: (e) => toast.error(e.message),
    }),
  );
};

export const useDeleteAgentChat = (agentId: string) => {
  const trpc = useTRPC();
  const refresh = useRefreshAgents(agentId);
  return useMutation(
    trpc.agents.deleteChat.mutationOptions({
      onSuccess: () => {
        toast.success("Chat deleted");
        refresh();
      },
      onError: (e) => toast.error(e.message),
    }),
  );
};

export const useUpsertAgentMemory = (agentId: string) => {
  const trpc = useTRPC();
  const refresh = useRefreshAgents(agentId);
  return useMutation(
    trpc.agents.upsertMemory.mutationOptions({
      onSuccess: () => {
        toast.success("Memory saved");
        refresh();
      },
      onError: (e) => toast.error(e.message),
    }),
  );
};

export const useDeleteAgentMemory = (agentId: string) => {
  const trpc = useTRPC();
  const refresh = useRefreshAgents(agentId);
  return useMutation(
    trpc.agents.deleteMemory.mutationOptions({
      onSuccess: () => {
        toast.success("Memory removed");
        refresh();
      },
      onError: (e) => toast.error(e.message),
    }),
  );
};
