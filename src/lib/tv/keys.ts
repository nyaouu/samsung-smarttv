import type { Macro, MacroStep } from "./types";

export const KEY_PATTERN = /^KEY_[A-Z0-9_]{1,40}$/;

export const MAX_STEPS = 200;
export const MAX_WAIT_MS = 30_000;
export const MAX_TEXT_LENGTH = 200;

/** Normalises "home" / "key_home" / "KEY_HOME" -> "KEY_HOME". */
export function normalizeKey(input: string): string {
  const upper = input.trim().toUpperCase().replace(/\s+/g, "_");
  return upper.startsWith("KEY_") ? upper : `KEY_${upper}`;
}

/** Keys offered as autocomplete in the "raw key" box. Any KEY_* is accepted. */
export const KNOWN_KEYS = [
  "KEY_POWER",
  "KEY_HOME",
  "KEY_MENU",
  "KEY_SOURCE",
  "KEY_RETURN",
  "KEY_EXIT",
  "KEY_ENTER",
  "KEY_UP",
  "KEY_DOWN",
  "KEY_LEFT",
  "KEY_RIGHT",
  "KEY_VOLUP",
  "KEY_VOLDOWN",
  "KEY_MUTE",
  "KEY_CHUP",
  "KEY_CHDOWN",
  "KEY_PRECH",
  "KEY_CH_LIST",
  "KEY_GUIDE",
  "KEY_INFO",
  "KEY_TOOLS",
  "KEY_PLAY",
  "KEY_PAUSE",
  "KEY_STOP",
  "KEY_REWIND",
  "KEY_FF",
  "KEY_REC",
  "KEY_RED",
  "KEY_GREEN",
  "KEY_YELLOW",
  "KEY_CYAN",
  "KEY_HDMI",
  "KEY_HDMI1",
  "KEY_HDMI2",
  "KEY_HDMI3",
  "KEY_HDMI4",
  "KEY_TV",
  "KEY_CAPTION",
  "KEY_SLEEP",
  "KEY_PICTURE_SIZE",
  "KEY_YOUTUBE",
  "KEY_APPLE_MUSIC",
  "KEY_NETFLIX",
  "KEY_PRIME_VIDEO",
  "KEY_0",
  "KEY_1",
  "KEY_2",
  "KEY_3",
  "KEY_4",
  "KEY_5",
  "KEY_6",
  "KEY_7",
  "KEY_8",
  "KEY_9",
] as const;

/**
 * Parses the text form of a macro: comma separated tokens.
 *   KEY_HOME        -> key press (the KEY_ prefix is optional: "home")
 *   wait:500        -> pause 500 ms
 *   text:hello      -> types text into the focused field on the TV
 */
export function parseSteps(source: string): { steps: MacroStep[]; error?: string } {
  const tokens = source
    .split(/[,\n]/)
    .map((t) => t.trim())
    .filter(Boolean);

  if (tokens.length === 0) return { steps: [], error: "Add at least one step" };
  if (tokens.length > MAX_STEPS) return { steps: [], error: `Too many steps (max ${MAX_STEPS})` };

  const steps: MacroStep[] = [];
  for (const token of tokens) {
    const waitMatch = /^wait\s*:\s*(\d+)$/i.exec(token);
    if (waitMatch) {
      const ms = Number(waitMatch[1]);
      if (ms > MAX_WAIT_MS) return { steps: [], error: `wait is limited to ${MAX_WAIT_MS} ms` };
      steps.push({ type: "wait", ms });
      continue;
    }
    const textMatch = /^text\s*:(.*)$/i.exec(token);
    if (textMatch) {
      const text = textMatch[1].trim();
      if (!text) return { steps: [], error: "text: needs some content" };
      if (text.length > MAX_TEXT_LENGTH) return { steps: [], error: "text step is too long" };
      steps.push({ type: "text", text });
      continue;
    }
    const key = normalizeKey(token);
    if (!KEY_PATTERN.test(key)) return { steps: [], error: `Invalid key "${token}"` };
    steps.push({ type: "key", key });
  }
  return { steps };
}

export function defaultMacros(): Macro[] {
  return [
    {
      id: "youtube-home",
      name: "YouTube (via Home)",
      steps: "KEY_HOME, KEY_DOWN, KEY_RIGHT, KEY_RIGHT, KEY_ENTER",
      delay: 450,
    },
    {
      id: "music-home",
      name: "Apple Music (via Home)",
      steps: "KEY_HOME, KEY_DOWN, KEY_RIGHT, KEY_RIGHT, KEY_RIGHT, KEY_ENTER",
      delay: 450,
    },
  ];
}
