"use client";

import {
  AlertTriangleIcon,
  CircleStopIcon,
  KeyRoundIcon,
  Loader2Icon,
  PlugZapIcon,
  RefreshCwIcon,
  SettingsIcon,
  TvIcon,
  UnplugIcon,
  ZapIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { TVConnectionStatus } from "@/lib/tv/types";
import { cn } from "@/lib/utils";
import { PowerButton } from "./power-button";
import { useTV } from "./tv-provider";

const DOT: Record<TVConnectionStatus, string> = {
  connected: "bg-emerald-500",
  connecting: "bg-amber-400 animate-pulse",
  awaiting_approval: "bg-amber-400 animate-pulse",
  waking: "bg-sky-400 animate-pulse",
  disconnected: "bg-red-500",
};

const LABEL: Record<TVConnectionStatus, string> = {
  connected: "Connected",
  connecting: "Connecting",
  awaiting_approval: "Waiting for Allow",
  waking: "Waking",
  disconnected: "Offline",
};

export function StatusHeader({ onOpenSettings }: { onOpenSettings: () => void }) {
  const { status, serverOffline, connection, stopMacro, refresh } = useTV();
  const state = status?.status ?? "disconnected";
  const working = state === "connecting" || state === "waking" || state === "awaiting_approval";

  return (
    <header className="sticky top-0 z-30 border-b bg-background/80 pt-[env(safe-area-inset-top)] backdrop-blur supports-backdrop-filter:bg-background/60">
      <div className="mx-auto flex w-full max-w-7xl items-center gap-3 px-3 py-2.5 sm:px-4 lg:px-6">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <TvIcon className="size-5" />
        </div>

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-sm leading-tight font-semibold sm:text-base">Samsung Smart TV</h1>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className={cn("size-2 shrink-0 rounded-full", serverOffline ? "bg-red-500" : DOT[state])} />
            <span className="truncate">
              {serverOffline ? "Remote server unreachable" : (status?.message ?? "Loading…")}
            </span>
            {status?.ip && <span className="hidden font-mono sm:inline">· {status.ip}</span>}
          </div>
        </div>

        <Badge variant="outline" className="hidden sm:inline-flex">
          {working && <Loader2Icon className="animate-spin" />}
          {serverOffline ? "Server offline" : status ? LABEL[state] : "Loading"}
        </Badge>

        <div className="flex shrink-0 items-center gap-1.5">
          {state === "connected" ? (
            <Button type="button" size="icon" variant="ghost" aria-label="Disconnect" title="Disconnect" onClick={() => void connection("disconnect")}>
              <UnplugIcon />
            </Button>
          ) : (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label="Connect"
              title="Connect"
              disabled={working}
              onClick={() => void connection("connect")}
            >
              <PlugZapIcon />
            </Button>
          )}
          <PowerButton size="icon" variant="ghost" />
          <Button type="button" size="icon" variant="ghost" aria-label="Settings" title="Settings" onClick={onOpenSettings}>
            <SettingsIcon />
          </Button>
        </div>
      </div>

      {status?.busy && (
        <Banner tone="info">
          <Loader2Icon className="size-4 shrink-0 animate-spin" />
          <span className="min-w-0 flex-1 truncate">Running: {status.busy.name}</span>
          <Button type="button" size="xs" variant="secondary" onClick={() => void stopMacro()}>
            <CircleStopIcon /> Stop
          </Button>
        </Banner>
      )}

      {serverOffline && (
        <Banner tone="error">
          <AlertTriangleIcon className="size-4 shrink-0" />
          <span className="min-w-0 flex-1">Lost contact with the remote server. Is it still running on your computer?</span>
          <Button type="button" size="xs" variant="secondary" onClick={() => void refresh()}>
            <RefreshCwIcon /> Retry
          </Button>
        </Banner>
      )}

      {!serverOffline && status && state === "disconnected" && (status.error || !status.configured) && (
        <Banner tone="error">
          <AlertTriangleIcon className="size-4 shrink-0" />
          <span className="min-w-0 flex-1">
            {status.configured ? status.error : "Enter your TV's IP address to get started."}
          </span>
          {status.configured ? (
            <div className="flex shrink-0 gap-1.5">
              <Button type="button" size="xs" variant="secondary" onClick={() => void connection("connect")}>
                <RefreshCwIcon /> Retry
              </Button>
              <Button type="button" size="xs" variant="secondary" onClick={() => void connection("wake")}>
                <ZapIcon /> Wake
              </Button>
              <Button type="button" size="xs" variant="secondary" onClick={() => void connection("pair")}>
                <KeyRoundIcon /> New token
              </Button>
            </div>
          ) : (
            <Button type="button" size="xs" variant="secondary" onClick={onOpenSettings}>
              <SettingsIcon /> Settings
            </Button>
          )}
        </Banner>
      )}
    </header>
  );
}

function Banner({ tone, children }: { tone: "info" | "error"; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "border-t px-3 py-2 text-xs sm:px-4 lg:px-6",
        tone === "error" ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-foreground",
      )}
    >
      <div className="mx-auto flex w-full max-w-7xl items-center gap-2">{children}</div>
    </div>
  );
}
