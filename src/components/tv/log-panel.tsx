"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { LogLevel } from "@/lib/tv/types";
import { cn } from "@/lib/utils";
import { useTV } from "./tv-provider";

const LEVEL_STYLE: Record<LogLevel, string> = {
  info: "text-muted-foreground",
  success: "text-emerald-500",
  warn: "text-amber-500",
  error: "text-red-500",
};

export function LogPanel({ className }: { className?: string }) {
  const { status } = useTV();
  const entries = [...(status?.log ?? [])].reverse();

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Activity</CardTitle>
        <CardDescription>What the server is doing with the TV, newest first.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="max-h-56 space-y-1 overflow-y-auto font-mono text-xs" aria-live="polite">
          {entries.length === 0 && <li className="text-muted-foreground">Nothing yet.</li>}
          {entries.map((entry) => (
            <li key={entry.id} className="flex gap-2">
              <time className="shrink-0 text-muted-foreground/70 tabular-nums" suppressHydrationWarning>
                {new Date(entry.at).toLocaleTimeString([], { hour12: false })}
              </time>
              <span className={cn("break-words", LEVEL_STYLE[entry.level])}>{entry.message}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
