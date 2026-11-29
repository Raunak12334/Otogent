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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useCreateAgent, useUpdateAgent } from "../hooks/use-agents";
import { AgentAvatar } from "./agent-avatar";
import type { AgentItem } from "./agent-card";

type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** Pass an agent to edit it; leave empty to create. */
    agent?: AgentItem | null;
};

export function AgentDialog({ open, onOpenChange, agent }: Props) {
    const create = useCreateAgent();
    const update = useUpdateAgent();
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

    const pending = create.isPending || update.isPending;
    const canSave = name.trim() !== "" && instructions.trim() !== "" && !pending;

    const save = () => {
        const values = {
            name,
            role,
            instructions,
            avatarSeed,
        };
        const done = { onSuccess: () => onOpenChange(false) };
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>{isEdit ? "Edit agent" : "Create agent"}</DialogTitle>
                    <DialogDescription>
                        An agent is a saved strategy. Automations run it with live market data.
                    </DialogDescription>
                </DialogHeader>

                <div className="grid gap-4">
                    <div className="flex items-center gap-3">
                        {avatarSeed ? <AgentAvatar seed={avatarSeed} name={name} size={56} /> : null}
                        <Button type="button" variant="outline" size="sm" onClick={() => setAvatarSeed(crypto.randomUUID())}>
                            <Shuffle className="size-4" /> Shuffle avatar
                        </Button>
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="agent-name">Name</Label>
                        <Input id="agent-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Funding Watcher" />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="agent-role">Role</Label>
                        <Input id="agent-role" value={role} onChange={(e) => setRole(e.target.value)} placeholder="Funding rate analyst" />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="agent-instructions">Instructions</Label>
                        <Textarea
                            id="agent-instructions"
                            rows={6}
                            value={instructions}
                            onChange={(e) => setInstructions(e.target.value)}
                            placeholder="Describe the strategy in plain language: what to watch, when to alert, and what never to do."
                        />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="agent-model">Model</Label>
                        <SelectTrigger id="agent-model">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                        </SelectContent>
                    </div>
                </div>

                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>
                        Cancel
                    </Button>
                    <Button onClick={save} disabled={!canSave}>
                        {pending ? "Saving…" : isEdit ? "Save changes" : "Create agent"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
