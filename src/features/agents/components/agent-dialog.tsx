"use client";

import { Shuffle } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useUpgradeModal } from "@/hooks/use-upgrade-modal";
import { DEFAULT_MODEL_BY_PROVIDER } from "../constants";
import { useCreateAgent, useUpdateAgent } from "../hooks/use-agents";
import { AgentAvatar } from "./agent-avatar";
import type { AgentItem } from "./agent-card";

const AGENT_PRESETS = [
  {
    label: "Market analyst",
    name: "Ada",
    role: "Market analyst",
    instructions: "Monitor crypto market.",
  },
  {
    label: "News reviewer",
    name: "Pulse",
    role: "News reviewer",
    instructions:
      "Review breaking market news, summarize key catalysts, and flag sentiment shifts.",
  },
  {
    label: "Pricing data",
    name: "Ticker",
    role: "Pricing data",
    instructions:
      "Track live price feeds, spreads, and funding anomalies across venues.",
  },
  {
    label: "Order Book",
    name: "Depth",
    role: "Order Book",
    instructions:
      "Watch order book liquidity, resting walls, and sudden bid/ask imbalances.",
  },
] as const;

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Pass an agent to edit it; leave empty to create. */
  agent?: AgentItem | null;
};

export function AgentDialog({ open, onOpenChange, agent }: Props) {
  const create = useCreateAgent();
  const update = useUpdateAgent();
  const { handleError, modal } = useUpgradeModal();
  const isEdit = Boolean(agent);

  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [instructions, setInstructions] = useState("");
  const [avatarSeed, setAvatarSeed] = useState("");

  useEffect(() => {
    if (!open) return;
    setName(agent?.name ?? "");
    setRole(agent?.role ?? "");
    setInstructions(agent?.instructions ?? "");
    setAvatarSeed(agent?.avatarSeed ?? crypto.randomUUID());
  }, [open, agent]);

  const applyPreset = (preset: (typeof AGENT_PRESETS)[number]) => {
    if (!name.trim()) setName(preset.name);
    setRole(preset.role);
    setInstructions(preset.instructions);
  };

  const pending = create.isPending || update.isPending;
  const canSave = name.trim() !== "" && instructions.trim() !== "" && !pending;

  const save = () => {
    if (!canSave) return;
    const provider = agent?.provider ?? "GEMINI";
    const model = agent?.model ?? DEFAULT_MODEL_BY_PROVIDER[provider];

    const values = {
      name: name.trim(),
      role: role.trim(),
      instructions: instructions.trim(),
      provider,
      model,
      avatarSeed,
    };

    const callbacks = {
      onSuccess: () => onOpenChange(false),
      onError: (error: unknown) => {
        handleError(error);
      },
    };

    if (isEdit && agent) {
      update.mutate({ id: agent.id, ...values }, callbacks);
    } else {
      create.mutate(values, callbacks);
    }
  };

  return (
    <>
      {modal}
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{isEdit ? "Edit agent" : "New agent"}</DialogTitle>
            <DialogDescription>
              Give it a face, a name, and a job to do.
            </DialogDescription>
          </DialogHeader>

          <FieldGroup>
            {!isEdit ? (
              <div className="flex flex-wrap items-center gap-2">
                {AGENT_PRESETS.map((preset) => (
                  <Button
                    key={preset.label}
                    type="button"
                    variant={
                      role.trim() === preset.role ? "secondary" : "outline"
                    }
                    size="sm"
                    className="rounded-full"
                    onClick={() => applyPreset(preset)}
                  >
                    {preset.label}
                  </Button>
                ))}
              </div>
            ) : null}

            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                {avatarSeed ? (
                  <AgentAvatar seed={avatarSeed} name={name} size={44} />
                ) : null}
                <div className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium leading-none">Face</span>
                  <span className="text-xs text-muted-foreground">
                    Shuffle until you find one you like.
                  </span>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAvatarSeed(crypto.randomUUID())}
              >
                <Shuffle data-icon="inline-start" />
                Shuffle
              </Button>
            </div>

            <Field>
              <FieldLabel htmlFor="agent-name">Name</FieldLabel>
              <Input
                id="agent-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ada"
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="agent-role">Job</FieldLabel>
              <Input
                id="agent-role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="Market analyst"
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="agent-instructions">Instructions</FieldLabel>
              <Textarea
                id="agent-instructions"
                rows={4}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Monitor crypto market."
              />
            </Field>
          </FieldGroup>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="button" onClick={save} disabled={!canSave}>
              {pending ? "Saving…" : isEdit ? "Save changes" : "Create agent"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
