"use client";

import { type Node, type NodeProps, useReactFlow } from "@xyflow/react";
import { Bot } from "lucide-react";
import { memo, useState } from "react";
import { AGENT_CHANNEL_NAME } from "@/inngest/channels/agent";
import { useNodeStatus } from "../../hooks/use-node-status";
import { BaseExecutionNode } from "../base-execution-node";
import { fetchAgentRealtimeToken } from "./actions";
import { AgentNodeDialog, type AgentNodeFormValues } from "./dialog";
import type { AgentNodeData } from "./executor";

type AgentNodeType = Node<AgentNodeData>;

export const AgentNode = memo((props: NodeProps<AgentNodeType>) => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const { setNodes } = useReactFlow();

  const nodeStatus = useNodeStatus({
    nodeId: props.id,
    channel: AGENT_CHANNEL_NAME,
    topic: "status",
    refreshToken: fetchAgentRealtimeToken,
  });

  const handleOpenSettings = () => setDialogOpen(true);

  const handleSubmit = (values: AgentNodeFormValues) => {
    setNodes((nodes) =>
      nodes.map((node) => {
        if (node.id === props.id) {
          return {
            ...node,
            data: {
              ...node.data,
              ...values,
            },
          };
        }
        return node;
      }),
    );
  };

  const nodeData = props.data;
  const description = nodeData?.agentName
    ? `${nodeData.agentName}${nodeData.variableName ? ` -> ${nodeData.variableName}` : ""}`
    : nodeData?.agentId
      ? `Agent ${nodeData.agentId.slice(0, 8)}…`
      : "Not configured";

  return (
    <>
      <AgentNodeDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSubmit={handleSubmit}
        defaultValues={nodeData}
      />
      <BaseExecutionNode
        {...props}
        id={props.id}
        icon={Bot}
        name="AI Agent"
        status={nodeStatus}
        description={description}
        onSettings={handleOpenSettings}
        onDoubleClick={handleOpenSettings}
      />
    </>
  );
});

AgentNode.displayName = "AgentNode";
