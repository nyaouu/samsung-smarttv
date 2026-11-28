"use client";

import { SendHorizontalIcon, Volume1Icon, Volume2Icon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { KNOWN_KEYS, KEY_PATTERN, normalizeKey } from "@/lib/tv/keys";
import { cn } from "@/lib/utils";
import { RemoteButton } from "./remote-button";
import { useTV } from "./tv-provider";

export function KeypadPanel({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <NumberPad />
      <VolumeSteps />
      <RawKey />
    </div>
  );
}

function NumberPad() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Number pad</CardTitle>
      </CardHeader>
      <CardContent className="mx-auto grid w-full max-w-xs grid-cols-3 gap-2">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <RemoteButton key={n} tvKey={`KEY_${n}`} label={String(n)} variant="secondary" className="h-12 text-lg">
            {n}
          </RemoteButton>
        ))}
        <RemoteButton tvKey="KEY_PRECH" label="Previous channel" variant="outline" className="h-12 text-xs">
          PRE-CH
        </RemoteButton>
        <RemoteButton tvKey="KEY_0" label="0" variant="secondary" className="h-12 text-lg">
          0
        </RemoteButton>
        <RemoteButton tvKey="KEY_GUIDE" label="Guide" variant="outline" className="h-12 text-xs">
          GUIDE
        </RemoteButton>
        <RemoteButton tvKey="KEY_CAPTION" label="Subtitles" variant="outline" className="h-10 text-xs">
          CC
        </RemoteButton>
        <RemoteButton tvKey="KEY_PICTURE_SIZE" label="Picture size" variant="outline" className="h-10 text-xs">
          ASPECT
        </RemoteButton>
        <RemoteButton tvKey="KEY_SLEEP" label="Sleep timer" variant="outline" className="h-10 text-xs">
          SLEEP
        </RemoteButton>
      </CardContent>
    </Card>
  );
}

function VolumeSteps() {
  const { pressMany } = useTV();
  const steps = [-10, -5, -1, 1, 5, 10];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Volume steps</CardTitle>
        <CardDescription>Jump several steps at once (like /vol +5 in the CLI).</CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-6 gap-2">
        {steps.map((n) => (
          <Button
            key={n}
            type="button"
            variant="outline"
            className="h-10 touch-manipulation px-0"
            aria-label={`Volume ${n > 0 ? "+" : ""}${n}`}
            onClick={() => pressMany(n > 0 ? "KEY_VOLUP" : "KEY_VOLDOWN", Math.abs(n))}
          >
            {n > 0 ? <Volume2Icon /> : <Volume1Icon />}
            <span className="tabular-nums">{n > 0 ? `+${n}` : n}</span>
          </Button>
        ))}
      </CardContent>
    </Card>
  );
}

function RawKey() {
  const { press } = useTV();
  const [value, setValue] = useState("");
  const key = value ? normalizeKey(value) : "";
  const valid = KEY_PATTERN.test(key);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (valid) press(key);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Raw key</CardTitle>
        <CardDescription>Any Samsung key code, e.g. KEY_HDMI1, KEY_SOURCE or just “home”.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="flex gap-2">
          <Input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="KEY_HOME"
            list="tv-known-keys"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            aria-invalid={value !== "" && !valid}
            className="font-mono"
          />
          <datalist id="tv-known-keys">
            {KNOWN_KEYS.map((k) => (
              <option key={k} value={k} />
            ))}
          </datalist>
          <Button type="submit" disabled={!valid} className="h-8 shrink-0">
            <SendHorizontalIcon />
            Send
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
