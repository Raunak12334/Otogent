import type { AgentMemory } from "@/generated/prisma/client";

type PromptAgent = {
  name: string;
  role: string;
  instructions: string;
};

export function buildAgentSystemPrompt(
  agent: PromptAgent,
  memories: Pick<AgentMemory, "key" | "content">[],
  options?: { includeToolGuidance?: boolean },
): string {
  const sections: string[] = [
    `You are ${agent.name}${agent.role ? `, ${agent.role}` : ""}.`,
    `Current timestamp: ${new Date().toISOString()}`,
    `## Instructions\n${agent.instructions.trim()}`,
  ];

  if (memories.length > 0) {
    const memoryLines = memories
      .map((m) => `- **${m.key}**: ${m.content}`)
      .join("\n");
    sections.push(
      `## Persistent Cross-Chat Memory\nUse these remembered facts and preferences across conversations:\n${memoryLines}`,
    );
  }

  if (options?.includeToolGuidance !== false) {
    sections.push(
      `## Capabilities\n` +
        `- Use \`saveMemory\` when the user shares durable preferences, rules, or facts worth remembering in future chats (use short, descriptive snake_case or kebab-case keys).\n` +
        `- Use \`deleteMemory\` when a remembered fact is outdated or the user asks you to forget it.\n` +
        `- Use \`listWorkflows\` and \`runWorkflow\` when the user asks to inspect or run one of their Otogent automations.`,
    );
  }

  return sections.join("\n\n");
}
