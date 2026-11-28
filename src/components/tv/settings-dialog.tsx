"use client";

import { EyeIcon, EyeOffIcon, KeyRoundIcon } from "lucide-react";
import { useState } from "react";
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
import type { TVConfig } from "@/lib/tv/types";
import { useTV } from "./tv-provider";

export function SettingsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { config } = useTV();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {/* Remount every time it opens so fields always reflect the saved config. */}
        {open && config && <SettingsForm key={String(open)} config={config} onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function SettingsForm({ config, onClose }: { config: TVConfig; onClose: () => void }) {
  const { saveConfig, connection } = useTV();
  const [ip, setIp] = useState(config.ip);
  const [mac, setMac] = useState(config.mac);
  const [broadcast, setBroadcast] = useState(config.broadcast);
  const [appName, setAppName] = useState(config.appName);
  const [token, setToken] = useState(config.token);
  const [showToken, setShowToken] = useState(false);
  const [saving, setSaving] = useState(false);

  const save = async (afterSave?: () => Promise<void>) => {
    setSaving(true);
    const saved = await saveConfig({ ip, mac, broadcast, appName, token });
    setSaving(false);
    if (!saved) return;
    await afterSave?.();
    onClose();
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>TV settings</DialogTitle>
        <DialogDescription>
          Saved on this computer. Changing the IP, token or app name reconnects automatically.
        </DialogDescription>
      </DialogHeader>

      <div className="grid gap-3">
        <Field id="tv-ip" label="TV IP address">
          <Input id="tv-ip" value={ip} onChange={(e) => setIp(e.target.value)} inputMode="decimal" placeholder="192.168.0.111" autoComplete="off" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field id="tv-mac" label="MAC (Wake-on-LAN)">
            <Input id="tv-mac" value={mac} onChange={(e) => setMac(e.target.value)} placeholder="04:CB:01:8E:2E:4C" autoComplete="off" className="font-mono" />
          </Field>
          <Field id="tv-bc" label="Broadcast">
            <Input id="tv-bc" value={broadcast} onChange={(e) => setBroadcast(e.target.value)} inputMode="decimal" placeholder="192.168.0.255" autoComplete="off" />
          </Field>
        </div>
        <Field id="tv-app" label="App name (shown on the TV's Allow popup)">
          <Input id="tv-app" value={appName} onChange={(e) => setAppName(e.target.value)} maxLength={32} autoComplete="off" />
        </Field>
        <Field id="tv-token" label="Token">
          <div className="flex gap-2">
            <Input
              id="tv-token"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              type={showToken ? "text" : "password"}
              placeholder="empty = ask the TV for a new one"
              autoComplete="off"
              className="font-mono"
            />
            <Button
              type="button"
              size="icon"
              variant="outline"
              aria-label={showToken ? "Hide token" : "Show token"}
              onClick={() => setShowToken((v) => !v)}
            >
              {showToken ? <EyeOffIcon /> : <EyeIcon />}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            A token only works together with the app name it was created for. If it stops working, the TV will show
            an Allow popup and a new token is saved for you.
          </p>
        </Field>
      </div>

      <DialogFooter className="sm:justify-between">
        <Button
          type="button"
          variant="outline"
          disabled={saving}
          onClick={() => void save(() => connection("pair"))}
        >
          <KeyRoundIcon /> Pair new token
        </Button>
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" disabled={saving} onClick={() => void save()}>
            Save
          </Button>
        </div>
      </DialogFooter>
    </>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}
