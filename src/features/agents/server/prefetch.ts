import { prefetch, trpc } from "@/trpc/server";

export const prefetchAgents = () => {
  return prefetch(trpc.agents.list.queryOptions());
};

export const prefetchAgent = (id: string) => {
  return prefetch(trpc.agents.getOne.queryOptions({ id }));
};
