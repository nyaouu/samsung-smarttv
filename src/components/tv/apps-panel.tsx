"use client";

import { MusicIcon, PlayIcon, SearchIcon, SendIcon, TvIcon, TypeIcon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { RemoteButton } from "./remote-button";
import { useTV } from "./tv-provider";

export function AppsPanel({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <QuickLaunch />
      <YouTubeSearch />
      <TextToTV />
    </div>
  );
}

function QuickLaunch() {
  const { config, runMacro, status } = useTV();
  const busy = Boolean(status?.busy);
  const youtubeHome = config?.macros.find((m) => m.id === "youtube-home");
  const musicHome = config?.macros.find((m) => m.id === "music-home");

  return (
    <Card>
      <CardHeader>
        <CardTitle>Apps &amp; inputs</CardTitle>
        <CardDescription>Direct launch keys, or the Home-screen shortcut if your TV ignores them.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-2">
          <RemoteButton tvKey="KEY_YOUTUBE" label="YouTube" variant="secondary" className="h-14 justify-start gap-2.5 px-3 text-sm">
            <PlayIcon className="text-red-500" />
            <span className="flex flex-col items-start leading-tight">
              <span>YouTube</span>
              <span className="text-xs font-normal text-muted-foreground">Direct key</span>
            </span>
          </RemoteButton>
          <RemoteButton
            tvKey="KEY_APPLE_MUSIC"
            label="Apple Music"
            variant="secondary"
            className="h-14 justify-start gap-2.5 px-3 text-sm"
          >
            <MusicIcon className="text-pink-500" />
            <span className="flex flex-col items-start leading-tight">
              <span>Apple Music</span>
              <span className="text-xs font-normal text-muted-foreground">Direct key</span>
            </span>
          </RemoteButton>
          <Button
            type="button"
            variant="outline"
            disabled={!youtubeHome || busy}
            className="h-12 justify-start gap-2.5 px-3 text-[13px]"
            onClick={() => youtubeHome && void runMacro(youtubeHome.id)}
          >
            <PlayIcon className="text-red-500" />
            YouTube via Home
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={!musicHome || busy}
            className="h-12 justify-start gap-2.5 px-3 text-[13px]"
            onClick={() => musicHome && void runMacro(musicHome.id)}
          >
            <MusicIcon className="text-pink-500" />
            Music via Home
          </Button>
        </div>

        <div>
          <p className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">Inputs</p>
          <div className="grid grid-cols-5 gap-2">
            <RemoteButton tvKey="KEY_TV" label="TV" variant="outline" className="h-10">
              <TvIcon />
            </RemoteButton>
            {[1, 2, 3, 4].map((n) => (
              <RemoteButton key={n} tvKey={`KEY_HDMI${n}`} label={`HDMI ${n}`} variant="outline" className="h-10 text-xs">
                HDMI{n}
              </RemoteButton>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function YouTubeSearch() {
  const { youtube, status } = useTV();
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"direct" | "home">("direct");
  const busy = Boolean(status?.busy);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void youtube(query.trim(), mode);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>YouTube search</CardTitle>
        <CardDescription>Opens YouTube on the TV, focuses the search box and types for you.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="flex flex-col gap-3">
          <div className="flex gap-2">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search YouTube…"
              enterKeyHint="search"
              autoComplete="off"
              maxLength={200}
            />
            <Button type="submit" disabled={busy} className="h-8 shrink-0">
              <SearchIcon />
              <span className="hidden sm:inline">{query.trim() ? "Search" : "Open"}</span>
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1" role="radiogroup" aria-label="Launch method">
            {(
              [
                ["direct", "Direct key"],
                ["home", "Via Home macro"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={mode === value}
                onClick={() => setMode(value)}
                className={cn(
                  "rounded-md px-2 py-1.5 text-xs font-medium transition-colors",
                  mode === value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function TextToTV() {
  const { sendText } = useTV();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  const send = async (enter: boolean) => {
    const value = text.trim();
    if (!value || sending) return;
    setSending(true);
    const ok = await sendText(value, enter);
    setSending(false);
    if (ok && enter) setText("");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TypeIcon className="size-4" /> Type on TV
        </CardTitle>
        <CardDescription>Sends text into whichever input box is focused on the TV (search, login, …).</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void send(true);
          }}
        >
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Text to type…"
            autoComplete="off"
            maxLength={200}
          />
          <Button type="button" variant="outline" className="h-8 shrink-0" disabled={!text.trim() || sending} onClick={() => void send(false)}>
            <SendIcon />
            <span className="hidden sm:inline">Send</span>
          </Button>
          <Button type="submit" className="h-8 shrink-0" disabled={!text.trim() || sending}>
            Send + Enter
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
