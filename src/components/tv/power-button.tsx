"use client";

import { PowerIcon } from "lucide-react";
import { useEffect, useState, type ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useTV } from "./tv-provider";

type Props = Omit<ComponentProps<typeof Button>, "onClick"> & { showLabel?: boolean };

/**
 * Connected: tap twice to turn the TV off (the first tap arms it for 3 s).
 * Disconnected: one tap sends Wake-on-LAN.
 */
export function PowerButton({ showLabel = false, className, variant = "secondary", ...props }: Props) {
  const { connected, status, connection } = useTV();
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);

  const waking = status?.status === "waking";
  const label = connected ? (armed ? "Tap again to power off" : "Power off") : waking ? "Waking…" : "Wake TV";

  return (
    <Button
      type="button"
      aria-label={label}
      title={label}
      disabled={waking}
      variant={armed ? "destructive" : variant}
      className={cn("touch-manipulation select-none", armed && "animate-pulse", className)}
      onClick={() => {
        if (!connected) return void connection("wake");
        if (!armed) return setArmed(true);
        setArmed(false);
        void connection("power");
      }}
      {...props}
    >
      <PowerIcon className={cn(connected ? "text-destructive" : "text-emerald-500")} />
      {showLabel && <span>{label}</span>}
    </Button>
  );
}
