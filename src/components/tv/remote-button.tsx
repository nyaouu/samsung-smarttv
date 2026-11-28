"use client";

import { useEffect, useRef, type ComponentProps, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useTV } from "./tv-provider";

type ButtonProps = ComponentProps<typeof Button>;

interface RemoteButtonProps extends Omit<ButtonProps, "onClick" | "onPointerDown" | "children"> {
  /** Samsung key code such as KEY_VOLUP. */
  tvKey: string;
  /** Hold the button to keep sending the key (volume, arrows, channel). */
  repeat?: boolean;
  label: string;
  children?: ReactNode;
}

const HOLD_DELAY_MS = 420;
const REPEAT_MS = 140;

/**
 * A button that sends one TV key. Fires on pointer-down for instant feedback on touch
 * screens, and keeps firing while held when `repeat` is set. Keyboard activation
 * (Enter/Space on a focused button) is handled through `click` with `detail === 0`.
 */
export function RemoteButton({ tvKey, repeat = false, label, className, children, ...props }: RemoteButtonProps) {
  const { press } = useTV();
  const holdTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const repeatTimer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  const stop = () => {
    clearTimeout(holdTimer.current);
    clearInterval(repeatTimer.current);
  };
  useEffect(() => stop, []);

  const fire = () => {
    press(tvKey);
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(8);
  };

  return (
    <Button
      type="button"
      aria-label={label}
      title={label}
      className={cn("touch-manipulation select-none", className)}
      onPointerDown={(e) => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        fire();
        if (repeat) {
          stop();
          holdTimer.current = setTimeout(() => {
            repeatTimer.current = setInterval(fire, REPEAT_MS);
          }, HOLD_DELAY_MS);
        }
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onBlur={stop}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => {
        if (e.detail === 0) fire(); // keyboard activation
      }}
      {...props}
    >
      {children}
    </Button>
  );
}
