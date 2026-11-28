import { promises as fs } from "node:fs";
import path from "node:path";
import { defaultMacros, parseSteps } from "@/lib/tv/keys";
import type { Macro, TVConfig } from "@/lib/tv/types";

const CONFIG_DIR = path.join(process.cwd(), ".data");
const CONFIG_FILE = path.join(CONFIG_DIR, "tv-config.json");

export class ValidationError extends Error {}

const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

/** Only private LAN addresses are accepted so this server cannot be used to reach the internet. */
function isPrivateIPv4(value: string): boolean {
  const m = IPV4.exec(value);
  if (!m) return false;
  const [a, b, c, d] = m.slice(1).map(Number);
  if ([a, b, c, d].some((n) => n > 255)) return false;
  return (
    // Loopback is only allowed in development so the app can be tested against a mock TV.
    (process.env.NODE_ENV !== "production" && a === 127) ||
    a === 10 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 169 && b === 254)
  );
}

function envDefaults(): TVConfig {
  return {
    ip: process.env.TV_IP?.trim() ?? "",
    mac: process.env.TV_MAC?.trim() ?? "",
    broadcast: process.env.TV_BROADCAST?.trim() ?? "",
    token: process.env.TV_TOKEN?.trim() ?? "",
    appName: process.env.TV_APP_NAME?.trim() || "SamsungWebRemote",
    macros: defaultMacros(),
  };
}

export function deriveBroadcast(ip: string): string {
  const m = IPV4.exec(ip);
  return m ? `${m[1]}.${m[2]}.${m[3]}.255` : "";
}

function normalizeMac(value: string): string {
  const hex = value.replace(/[^0-9a-f]/gi, "").toUpperCase();
  return hex.length === 12 ? hex.match(/../g)!.join(":") : value;
}

function validateMacro(raw: unknown, index: number): Macro {
  if (!raw || typeof raw !== "object") throw new ValidationError(`Macro #${index + 1} is invalid`);
  const m = raw as Record<string, unknown>;
  const name = String(m.name ?? "").trim();
  const steps = String(m.steps ?? "").trim();
  const delay = Number(m.delay ?? 400);
  const id = String(m.id ?? "").trim() || `macro-${Date.now().toString(36)}-${index}`;

  if (!name || name.length > 40) throw new ValidationError(`Macro #${index + 1}: name must be 1-40 characters`);
  if (!/^[\w-]{1,60}$/.test(id)) throw new ValidationError(`Macro "${name}": invalid id`);
  if (!Number.isFinite(delay) || delay < 0 || delay > 10_000) {
    throw new ValidationError(`Macro "${name}": delay must be 0-10000 ms`);
  }
  const parsed = parseSteps(steps);
  if (parsed.error) throw new ValidationError(`Macro "${name}": ${parsed.error}`);
  return { id, name, steps, delay: Math.round(delay) };
}

/** Validates a full or partial config. Throws ValidationError with a readable message. */
export function validateConfig(input: Partial<TVConfig>, base: TVConfig): TVConfig {
  const next: TVConfig = { ...base };

  if (input.ip !== undefined) {
    const ip = String(input.ip).trim();
    if (ip && !isPrivateIPv4(ip)) {
      throw new ValidationError("TV IP must be a private LAN IPv4 address (e.g. 192.168.0.111)");
    }
    next.ip = ip;
  }
  if (input.broadcast !== undefined) {
    const b = String(input.broadcast).trim();
    if (b && !isPrivateIPv4(b)) throw new ValidationError("Broadcast must be a private LAN IPv4 address");
    next.broadcast = b;
  }
  if (input.mac !== undefined) {
    const mac = normalizeMac(String(input.mac).trim());
    if (mac && !/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(mac)) {
      throw new ValidationError("MAC address must look like 04:CB:01:8E:2E:4C");
    }
    next.mac = mac;
  }
  if (input.token !== undefined) {
    const token = String(input.token).trim();
    if (!/^[A-Za-z0-9_-]{0,64}$/.test(token)) throw new ValidationError("Token may only contain letters, digits, - and _");
    next.token = token;
  }
  if (input.appName !== undefined) {
    const name = String(input.appName).trim();
    if (!name || name.length > 32) throw new ValidationError("App name must be 1-32 characters");
    next.appName = name;
  }
  if (input.macros !== undefined) {
    if (!Array.isArray(input.macros) || input.macros.length > 30) {
      throw new ValidationError("At most 30 macros are supported");
    }
    next.macros = input.macros.map(validateMacro);
    const ids = new Set(next.macros.map((m) => m.id));
    if (ids.size !== next.macros.length) throw new ValidationError("Macro ids must be unique");
  }

  if (!next.broadcast && next.ip) next.broadcast = deriveBroadcast(next.ip);
  return next;
}

const GLOBAL_KEY = Symbol.for("samsung-tv.config");
type Holder = { config?: TVConfig; loading?: Promise<TVConfig> };
const holder: Holder = ((globalThis as Record<symbol, unknown>)[GLOBAL_KEY] ??= {}) as Holder;

async function load(): Promise<TVConfig> {
  const defaults = envDefaults();
  try {
    const raw = JSON.parse(await fs.readFile(CONFIG_FILE, "utf8")) as Partial<TVConfig>;
    // Saved file wins over env. Invalid saved values fall back to env defaults.
    try {
      return validateConfig(raw, defaults);
    } catch {
      return validateConfig({}, defaults);
    }
  } catch {
    try {
      return validateConfig({}, defaults);
    } catch {
      return { ...defaults, ip: "", broadcast: "" };
    }
  }
}

export async function getConfig(): Promise<TVConfig> {
  if (holder.config) return holder.config;
  holder.loading ??= load().then((c) => (holder.config = c));
  return holder.loading;
}

async function persist(config: TVConfig): Promise<void> {
  await fs.mkdir(CONFIG_DIR, { recursive: true });
  const tmp = `${CONFIG_FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(config, null, 2), { mode: 0o600 });
  await fs.rename(tmp, CONFIG_FILE);
}

export async function updateConfig(patch: Partial<TVConfig>): Promise<TVConfig> {
  const current = await getConfig();
  const next = validateConfig(patch, current);
  holder.config = next;
  holder.loading = Promise.resolve(next);
  await persist(next);
  return next;
}
