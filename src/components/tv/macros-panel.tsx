"use client";

import { PencilIcon, PlayIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Textarea } from "@/components/ui/textarea";
import { parseSteps } from "@/lib/tv/keys";
import type { Macro } from "@/lib/tv/types";
import { cn } from "@/lib/utils";
import { useTV } from "./tv-provider";

const EMPTY: Macro = { id: "", name: "", steps: "KEY_HOME, KEY_RIGHT, KEY_ENTER", delay: 400 };

export function MacrosPanel({ className }: { className?: string }) {
  const { config, saveConfig, runMacro, status } = useTV();
  const [editing, setEditing] = useState<Macro | null>(null);
  const macros = config?.macros ?? [];
  const busy = Boolean(status?.busy);

  const remove = async (id: string) => {
    await saveConfig({ macros: macros.filter((m) => m.id !== id) });
  };

  const save = async (macro: Macro) => {
    const exists = macros.some((m) => m.id === macro.id);
    const next = exists ? macros.map((m) => (m.id === macro.id ? macro : m)) : [...macros, macro];
    const saved = await saveConfig({ macros: next });
    if (saved) setEditing(null);
  };

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Macros</CardTitle>
        <CardDescription>Chains of key presses that run on the server, so you can lock your phone while they finish.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {macros.length === 0 && <p className="text-sm text-muted-foreground">No macros yet.</p>}
        {macros.map((m) => (
          <div key={m.id} className="flex items-center gap-2 rounded-lg bg-muted/60 p-2 pl-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{m.name}</p>
              <p className="truncate font-mono text-[11px] text-muted-foreground">{m.steps}</p>
            </div>
            <Button
              type="button"
              size="icon"
              variant="secondary"
              aria-label={`Run ${m.name}`}
              disabled={busy}
              onClick={() => void runMacro(m.id)}
            >
              <PlayIcon />
            </Button>
            <Button type="button" size="icon" variant="ghost" aria-label={`Edit ${m.name}`} onClick={() => setEditing(m)}>
              <PencilIcon />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label={`Delete ${m.name}`}
              onClick={() => void remove(m.id)}
            >
              <Trash2Icon />
            </Button>
          </div>
        ))}
        <Button type="button" variant="outline" className="mt-1" onClick={() => setEditing({ ...EMPTY })}>
          <PlusIcon /> New macro
        </Button>
      </CardContent>

      <MacroEditor macro={editing} onClose={() => setEditing(null)} onSave={save} />
    </Card>
  );
}

function MacroEditor({
  macro,
  onClose,
  onSave,
}: {
  macro: Macro | null;
  onClose: () => void;
  onSave: (macro: Macro) => Promise<void>;
}) {
  return (
    <Dialog open={macro !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        {/* Remount per macro so the form always starts from its values. */}
        {macro && <MacroForm key={macro.id || "new"} macro={macro} onSave={onSave} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function MacroForm({
  macro,
  onSave,
  onClose,
}: {
  macro: Macro;
  onSave: (macro: Macro) => Promise<void>;
  onClose: () => void;
}) {
  const { runAdhocMacro, status } = useTV();
  const [name, setName] = useState(macro.name);
  const [steps, setSteps] = useState(macro.steps);
  const [delay, setDelay] = useState(String(macro.delay));
  const [saving, setSaving] = useState(false);

  const parsed = parseSteps(steps);
  const delayNum = Number(delay);
  const delayValid = Number.isFinite(delayNum) && delayNum >= 0 && delayNum <= 10_000;
  const valid = name.trim().length > 0 && !parsed.error && delayValid;

  const submit = async () => {
    if (!valid) return;
    setSaving(true);
    await onSave({
      id: macro.id || `macro-${Date.now().toString(36)}`,
      name: name.trim(),
      steps: steps.trim(),
      delay: Math.round(delayNum),
    });
    setSaving(false);
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>{macro.id ? "Edit macro" : "New macro"}</DialogTitle>
        <DialogDescription>
          Separate steps with commas. Use <code className="font-mono">KEY_*</code> codes (or just{" "}
          <code className="font-mono">home</code>), <code className="font-mono">wait:500</code> to pause, and{" "}
          <code className="font-mono">text:hello</code> to type.
        </DialogDescription>
      </DialogHeader>

      <div className="grid gap-3">
        <div className="grid gap-1.5">
          <Label htmlFor="macro-name">Name</Label>
          <Input id="macro-name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="macro-steps">Steps</Label>
          <Textarea
            id="macro-steps"
            value={steps}
            onChange={(e) => setSteps(e.target.value)}
            rows={4}
            className="font-mono text-xs"
            spellCheck={false}
            aria-invalid={Boolean(parsed.error)}
          />
          <p className={cn("text-xs", parsed.error ? "text-destructive" : "text-muted-foreground")}>
            {parsed.error ?? `${parsed.steps.length} steps`}
          </p>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="macro-delay">Delay between steps (ms)</Label>
          <Input
            id="macro-delay"
            inputMode="numeric"
            value={delay}
            onChange={(e) => setDelay(e.target.value.replace(/[^\d]/g, ""))}
            aria-invalid={!delayValid}
          />
        </div>
      </div>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          disabled={!valid || Boolean(status?.busy)}
          onClick={() => void runAdhocMacro(steps, delayNum, name.trim() || "Test macro")}
        >
          <PlayIcon /> Test
        </Button>
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="button" disabled={!valid || saving} onClick={() => void submit()}>
          Save
        </Button>
      </DialogFooter>
    </>
  );
}
