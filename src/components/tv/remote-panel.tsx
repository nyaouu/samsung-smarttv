"use client";

import {
  ArrowLeftIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  FastForwardIcon,
  HomeIcon,
  InfoIcon,
  ListIcon,
  MenuIcon,
  MinusIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  RewindIcon,
  SquareIcon,
  VolumeXIcon,
  XIcon,
  Settings2Icon,
  LogInIcon,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { PowerButton } from "./power-button";
import { RemoteButton } from "./remote-button";
import { useTV } from "./tv-provider";

export function RemotePanel({ className }: { className?: string }) {
  const { connected } = useTV();

  return (
    <Card className={cn("transition-opacity", !connected && "opacity-80", className)}>
      <CardContent className="flex flex-col items-center gap-5">
        {/* Top row */}
        <div className="grid w-full max-w-sm grid-cols-4 gap-2">
          <PowerButton className="h-11 w-full" showLabel={false} />
          <RemoteButton tvKey="KEY_SOURCE" label="Source" variant="secondary" className="h-11">
            <LogInIcon />
          </RemoteButton>
          <RemoteButton tvKey="KEY_TOOLS" label="Tools" variant="secondary" className="h-11">
            <Settings2Icon />
          </RemoteButton>
          <RemoteButton tvKey="KEY_INFO" label="Info" variant="secondary" className="h-11">
            <InfoIcon />
          </RemoteButton>
        </div>

        {/* D-pad */}
        <div className="relative grid aspect-square w-full max-w-[17rem] grid-cols-3 grid-rows-3 rounded-full bg-muted p-1.5 ring-1 ring-foreground/10">
          <RemoteButton
            tvKey="KEY_UP"
            label="Up"
            repeat
            variant="ghost"
            className="col-start-2 row-start-1 size-full rounded-full"
          >
            <ChevronUpIcon className="size-7" />
          </RemoteButton>
          <RemoteButton
            tvKey="KEY_LEFT"
            label="Left"
            repeat
            variant="ghost"
            className="col-start-1 row-start-2 size-full rounded-full"
          >
            <ChevronLeftIcon className="size-7" />
          </RemoteButton>
          <RemoteButton
            tvKey="KEY_ENTER"
            label="OK"
            variant="default"
            className="col-start-2 row-start-2 size-full rounded-full text-base font-semibold"
          >
            OK
          </RemoteButton>
          <RemoteButton
            tvKey="KEY_RIGHT"
            label="Right"
            repeat
            variant="ghost"
            className="col-start-3 row-start-2 size-full rounded-full"
          >
            <ChevronRightIcon className="size-7" />
          </RemoteButton>
          <RemoteButton
            tvKey="KEY_DOWN"
            label="Down"
            repeat
            variant="ghost"
            className="col-start-2 row-start-3 size-full rounded-full"
          >
            <ChevronDownIcon className="size-7" />
          </RemoteButton>
        </div>

        {/* Back / Home / Menu / Exit */}
        <div className="grid w-full max-w-sm grid-cols-4 gap-2">
          <RemoteButton tvKey="KEY_RETURN" label="Back" variant="secondary" className="h-11">
            <ArrowLeftIcon />
          </RemoteButton>
          <RemoteButton tvKey="KEY_HOME" label="Home" variant="secondary" className="h-11">
            <HomeIcon />
          </RemoteButton>
          <RemoteButton tvKey="KEY_MENU" label="Menu" variant="secondary" className="h-11">
            <MenuIcon />
          </RemoteButton>
          <RemoteButton tvKey="KEY_EXIT" label="Exit" variant="secondary" className="h-11">
            <XIcon />
          </RemoteButton>
        </div>

        {/* Volume / Mute / Channel */}
        <div className="grid w-full max-w-sm grid-cols-[1fr_auto_1fr] items-stretch gap-3">
          <Rocker
            title="VOL"
            up={{ tvKey: "KEY_VOLUP", label: "Volume up", icon: <PlusIcon /> }}
            down={{ tvKey: "KEY_VOLDOWN", label: "Volume down", icon: <MinusIcon /> }}
          />
          <div className="flex flex-col justify-center gap-2">
            <RemoteButton tvKey="KEY_MUTE" label="Mute" variant="secondary" className="h-11 w-14">
              <VolumeXIcon />
            </RemoteButton>
            <RemoteButton tvKey="KEY_CH_LIST" label="Channel list" variant="secondary" className="h-11 w-14">
              <ListIcon />
            </RemoteButton>
          </div>
          <Rocker
            title="CH"
            up={{ tvKey: "KEY_CHUP", label: "Channel up", icon: <ChevronUpIcon /> }}
            down={{ tvKey: "KEY_CHDOWN", label: "Channel down", icon: <ChevronDownIcon /> }}
          />
        </div>

        {/* Media */}
        <div className="grid w-full max-w-sm grid-cols-5 gap-2">
          <RemoteButton tvKey="KEY_REWIND" label="Rewind" variant="outline" className="h-10" repeat>
            <RewindIcon />
          </RemoteButton>
          <RemoteButton tvKey="KEY_PLAY" label="Play" variant="outline" className="h-10">
            <PlayIcon />
          </RemoteButton>
          <RemoteButton tvKey="KEY_PAUSE" label="Pause" variant="outline" className="h-10">
            <PauseIcon />
          </RemoteButton>
          <RemoteButton tvKey="KEY_STOP" label="Stop" variant="outline" className="h-10">
            <SquareIcon />
          </RemoteButton>
          <RemoteButton tvKey="KEY_FF" label="Fast forward" variant="outline" className="h-10" repeat>
            <FastForwardIcon />
          </RemoteButton>
        </div>

        {/* Colour keys */}
        <div className="grid w-full max-w-sm grid-cols-4 gap-2">
          {[
            ["KEY_RED", "Red", "bg-red-500 hover:bg-red-500/80"],
            ["KEY_GREEN", "Green", "bg-green-500 hover:bg-green-500/80"],
            ["KEY_YELLOW", "Yellow", "bg-yellow-400 hover:bg-yellow-400/80"],
            ["KEY_CYAN", "Blue", "bg-sky-500 hover:bg-sky-500/80"],
          ].map(([key, label, colour]) => (
            <RemoteButton key={key} tvKey={key} label={label} className={cn("h-5 rounded-full", colour)} />
          ))}
        </div>

        <p className="hidden text-center text-xs text-muted-foreground xl:block">
          Keyboard: arrows · Enter · Backspace = Back · H = Home · M = Mute · +/− = Volume · PgUp/PgDn = Channel
        </p>
      </CardContent>
    </Card>
  );
}

function Rocker({
  title,
  up,
  down,
}: {
  title: string;
  up: { tvKey: string; label: string; icon: React.ReactNode };
  down: { tvKey: string; label: string; icon: React.ReactNode };
}) {
  return (
    <div className="flex flex-col items-stretch overflow-hidden rounded-full bg-muted ring-1 ring-foreground/10">
      <RemoteButton tvKey={up.tvKey} label={up.label} repeat variant="ghost" className="h-14 rounded-none [&_svg]:size-5">
        {up.icon}
      </RemoteButton>
      <span className="text-center text-[10px] font-medium tracking-widest text-muted-foreground">{title}</span>
      <RemoteButton
        tvKey={down.tvKey}
        label={down.label}
        repeat
        variant="ghost"
        className="h-14 rounded-none [&_svg]:size-5"
      >
        {down.icon}
      </RemoteButton>
    </div>
  );
}
