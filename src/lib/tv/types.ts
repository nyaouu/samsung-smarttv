// Types shared between the Next.js server (src/server/tv) and the browser UI.

export type TVConnectionStatus =
  | "disconnected"
  | "connecting"
  | "awaiting_approval"
  | "connected"
  | "waking";

export type LogLevel = "info" | "success" | "warn" | "error";

export interface LogEntry {
  id: number;
  at: number;
  level: LogLevel;
  message: string;
}

/** One step of a macro / sequence. */
export type MacroStep =
  | { type: "key"; key: string }
  | { type: "wait"; ms: number }
  | { type: "text"; text: string };

export interface Macro {
  id: string;
  name: string;
  /** Text form: "KEY_HOME, KEY_DOWN, wait:500, text:hello" */
  steps: string;
  /** Delay between steps in ms. */
  delay: number;
}

export interface TVConfig {
  ip: string;
  mac: string;
  broadcast: string;
  token: string;
  /** Name shown on the TV's "Allow" popup. The token is bound to this name. */
  appName: string;
  macros: Macro[];
}

export interface TVStatus {
  status: TVConnectionStatus;
  message: string;
  error: string | null;
  configured: boolean;
  ip: string;
  tokenSet: boolean;
  /** When the current "Allow" popup request expires (epoch ms). */
  approvalDeadline: number | null;
  /** Set every time a new token was received from the TV (epoch ms). */
  tokenUpdatedAt: number | null;
  busy: { name: string; startedAt: number } | null;
  log: LogEntry[];
  serverTime: number;
}

export interface ApiError {
  error: string;
  code?: string;
}
