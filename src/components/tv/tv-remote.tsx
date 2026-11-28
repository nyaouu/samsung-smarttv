"use client";

import { useEffect, useState } from "react";
import { AppsPanel } from "./apps-panel";
import { KeypadPanel } from "./keypad-panel";
import { LogPanel } from "./log-panel";
import { MacrosPanel } from "./macros-panel";
import { PairingDialog } from "./pairing-dialog";
import { RemotePanel } from "./remote-panel";
import { SettingsDialog } from "./settings-dialog";
import { StatusHeader } from "./status-header";
import { TVProvider, useTV } from "./tv-provider";

export function TVRemote() {
  return (
    <TVProvider>
      <Shell />
    </TVProvider>
  );
}

function Shell() {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [setupDismissed, setSetupDismissed] = useState(false);
  const { status } = useTV();
  const needsSetup = status !== null && !status.configured && !setupDismissed;

  useKeyboardRemote();

  return (
    <div className="min-h-dvh">
      <StatusHeader onOpenSettings={() => setSettingsOpen(true)} />

      <main className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-4 p-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-4 md:grid-cols-[minmax(19rem,24rem)_minmax(0,1fr)] md:items-start xl:grid-cols-[minmax(20rem,25rem)_minmax(0,1fr)_minmax(18rem,22rem)] xl:p-6">
        <RemotePanel className="md:sticky md:top-20 md:col-start-1 md:row-span-2 md:row-start-1 xl:row-span-1" />
        <AppsPanel className="md:col-start-2 md:row-start-1" />
        <div className="flex flex-col gap-4 md:col-start-2 md:row-start-2 xl:col-start-3 xl:row-start-1">
          <KeypadPanel />
          <MacrosPanel />
          <LogPanel />
        </div>
      </main>

      <SettingsDialog
        open={settingsOpen || needsSetup}
        onOpenChange={(open) => {
          setSettingsOpen(open);
          if (!open) setSetupDismissed(true);
        }}
      />
      <PairingDialog />
    </div>
  );
}

const KEYBOARD_MAP: Record<string, string> = {
  ArrowUp: "KEY_UP",
  ArrowDown: "KEY_DOWN",
  ArrowLeft: "KEY_LEFT",
  ArrowRight: "KEY_RIGHT",
  Enter: "KEY_ENTER",
  Backspace: "KEY_RETURN",
  Escape: "KEY_RETURN",
  h: "KEY_HOME",
  m: "KEY_MUTE",
  "+": "KEY_VOLUP",
  "=": "KEY_VOLUP",
  "-": "KEY_VOLDOWN",
  PageUp: "KEY_CHUP",
  PageDown: "KEY_CHDOWN",
};

/** Desktop shortcut layer, the web version of the CLI's /nav mode. */
function useKeyboardRemote() {
  const { press } = useTV();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, button, a, [contenteditable], [role=dialog]")) return;
      if (document.querySelector("[role=dialog]")) return;

      const key = KEYBOARD_MAP[e.key] ?? KEYBOARD_MAP[e.key.toLowerCase()];
      if (!key) return;
      e.preventDefault();
      press(key);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [press]);
}
