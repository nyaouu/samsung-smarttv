"use client";

import { Loader2Icon, MonitorSmartphoneIcon } from "lucide-react";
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
import { useTV } from "./tv-provider";

/** Opens by itself whenever the TV is showing its "Allow" popup. */
export function PairingDialog() {
  const { status, connection, config } = useTV();
  const open = status?.status === "awaiting_approval";

  return (
    <Dialog open={open} onOpenChange={(next) => !next && void connection("disconnect")}>
      <DialogContent showCloseButton={false} className="sm:max-w-sm">
        <DialogHeader className="items-center text-center">
          <div className="flex size-14 items-center justify-center rounded-full bg-primary/10">
            <MonitorSmartphoneIcon className="size-7" />
          </div>
          <DialogTitle className="text-lg">Allow this remote on your TV</DialogTitle>
          <DialogDescription>
            Look at your TV screen: a popup asks to allow <strong>{config?.appName ?? "this remote"}</strong>. Select{" "}
            <strong>Allow</strong> with your original remote. A new token is then saved automatically.
          </DialogDescription>
        </DialogHeader>

        {open && <Countdown deadline={status.approvalDeadline} />}

        <DialogFooter className="sm:justify-center">
          <Button type="button" variant="outline" onClick={() => void connection("pair")}>
            Show popup again
          </Button>
          <Button type="button" variant="ghost" onClick={() => void connection("disconnect")}>
            Cancel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Countdown({ deadline }: { deadline: number | null }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);

  const seconds = deadline ? Math.max(0, Math.ceil((deadline - now) / 1000)) : null;
  return (
    <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
      <Loader2Icon className="size-4 animate-spin" />
      Waiting for approval{seconds !== null ? ` · ${seconds}s` : "…"}
    </div>
  );
}
