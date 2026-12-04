"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { Bot } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import z from "zod";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useTRPC } from "@/trpc/client";

const formSchema = z.object({
  variableName: z
    .string()
    .min(1, { message: "Variable name is required" })
    .regex(/^[A-Za-z_$][A-Za-z0-9_$]*$/, {
      message:
        "Variable name must start with a letter or underscore and can contain only letters, numbers, and underscores",
    }),
  agentId: z.string().min(1, { message: "Agent is required" }),
  agentName: z.string().optional(),
  userPrompt: z.string().min(1, { message: "User prompt is required" }),
  enableTools: z.boolean(),
});

export type AgentNodeFormValues = z.infer<typeof formSchema>;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: AgentNodeFormValues) => void;
  defaultValues?: Partial<AgentNodeFormValues>;
}

export const AgentNodeDialog = ({
  open,
  onOpenChange,
  onSubmit,
  defaultValues = {},
}: Props) => {
  const trpc = useTRPC();
  const { data: agents, isLoading: isLoadingAgents } = useQuery({
    ...trpc.agents.list.queryOptions(),
    enabled: open,
  });

  const form = useForm<AgentNodeFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      variableName: defaultValues.variableName || "agentResponse",
      agentId: defaultValues.agentId || "",
      agentName: defaultValues.agentName || "",
      userPrompt: defaultValues.userPrompt || "",
      enableTools: defaultValues.enableTools ?? true,
    },
  });

  useEffect(() => {
    if (open) {
      form.reset({
        variableName: defaultValues.variableName || "agentResponse",
        agentId: defaultValues.agentId || "",
        agentName: defaultValues.agentName || "",
        userPrompt: defaultValues.userPrompt || "",
        enableTools: defaultValues.enableTools ?? true,
      });
    }
  }, [open, defaultValues, form]);

  const watchVariableName = form.watch("variableName") || "agentResponse";

  const handleSubmit = (values: AgentNodeFormValues) => {
    const selectedAgent = (agents ?? []).find((a) => a.id === values.agentId);
    onSubmit({
      ...values,
      agentName: selectedAgent?.name ?? values.agentName,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Bot className="size-5" />
            AI Agent
          </DialogTitle>
          <DialogDescription>
            Run a saved Otogent agent with its instructions and cross-chat
            memory.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleSubmit)}
            className="mt-2 space-y-6"
          >
            <FormField
              control={form.control}
              name="variableName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Variable Name</FormLabel>
                  <FormControl>
                    <Input placeholder="agentResponse" {...field} />
                  </FormControl>
                  <FormDescription>
                    Access the output in subsequent nodes using:{" "}
                    <code className="rounded bg-muted px-1 py-0.5 text-xs">
                      {`{{${watchVariableName}.text}}`}
                    </code>
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="agentId"
              render={({ field }) => (
                <FormItem>
                  <div className="flex items-center justify-between">
                    <FormLabel>Agent</FormLabel>
                    <Link
                      href="/agents"
                      target="_blank"
                      className="text-xs text-primary hover:underline"
                    >
                      Manage agents
                    </Link>
                  </div>
                  <Select
                    onValueChange={field.onChange}
                    value={field.value}
                    disabled={isLoadingAgents}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select an Agent" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {agents && agents.length > 0 ? (
                        agents.map((a) => (
                          <SelectItem key={a.id} value={a.id}>
                            {a.name}
                            {a.role ? ` (${a.role})` : ""}
                          </SelectItem>
                        ))
                      ) : (
                        <div className="p-3 text-center text-xs text-muted-foreground">
                          No agents found.{" "}
                          <Link
                            href="/agents"
                            target="_blank"
                            className="text-primary underline"
                          >
                            Create one here
                          </Link>
                        </div>
                      )}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="userPrompt"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>User Prompt</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Analyze {{telegram.text}} or {{httpResponse.data}}"
                      className="min-h-[110px] font-mono text-sm"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    Supports Handlebars variables like{" "}
                    <code className="rounded bg-muted px-1 py-0.5 text-xs">
                      {"{{telegram.text}}"}
                    </code>
                    .
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="enableTools"
              render={({ field }) => (
                <FormItem className="flex flex-row items-start gap-3 rounded-lg border p-3">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={(checked) =>
                        field.onChange(Boolean(checked))
                      }
                    />
                  </FormControl>
                  <div className="space-y-0.5 leading-none">
                    <FormLabel>Enable Memory &amp; Workflow Tools</FormLabel>
                    <FormDescription>
                      Allow the agent to read/save cross-chat memory and trigger
                      workflows during execution.
                    </FormDescription>
                  </div>
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Save Configuration</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
