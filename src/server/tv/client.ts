import dgram from "node:dgram";
import WebSocket from "ws";
import { parseSteps } from "@/lib/tv/keys";
import type {
  LogEntry,
  LogLevel,
  MacroStep,
  TVConfig,
  TVConnectionStatus,
  TVStatus,
} from "@/lib/tv/types";
import { getConfig, updateConfig } from "./config";

export class TVError extends Error {
  constructor(
    message: string,
    public code: "not_connected" | "not_configured" | "busy" | "invalid" | "failed" = "failed",
  ) {
    super(message);
  }
}

type ConnectFailure = "unreachable" | "rejected" | "denied" | "timeout" | "superseded" | "error";
export type ConnectResult = { ok: true } | { ok: false; reason: ConnectFailure; error: string };

const APPROVAL_TIMEOUT_MS = 45_000;
const POPUP_HINT_DELAY_MS = 1_200;
const MAX_LOG = 60;
const UNREACHABLE_CODES = new Set([
  "ECONNREFUSED",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "ETIMEDOUT",
  "EHOSTDOWN",
  "ECONNRESET",
  "ENOTFOUND",
]);

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (signal?.aborted) return resolve();
    const timer = setTimeout(done, ms);
    function done() {
      clearTimeout(timer);
      signal?.removeEventListener("abort", done);
      resolve();
    }
    signal?.addEventListener("abort", done, { once: true });
  });

interface ConnectOptions {
  /** Connect without a token so the TV shows its "Allow" popup and issues a new token. */
  pair?: boolean;
  /** If the saved token is rejected, automatically retry in pair mode. */
  fallback?: boolean;
  handshakeTimeout?: number;
  /** Do not touch the public status (used while waking). */
  quiet?: boolean;
}

export class TVClient {
  private ws: WebSocket | null = null;
  private generation = 0;
  private status: TVConnectionStatus = "disconnected";
  private message = "Not connected";
  private error: string | null = null;
  private approvalDeadline: number | null = null;
  private tokenUpdatedAt: number | null = null;
  private logs: LogEntry[] = [];
  private logId = 0;
  private job: { name: string; startedAt: number; abort: AbortController } | null = null;
  private waking = false;

  // ───────────────────────── status ─────────────────────────

  async getStatus(): Promise<TVStatus> {
    const config = await getConfig();
    return {
      status: this.status,
      message: this.message,
      error: this.error,
      configured: Boolean(config.ip),
      ip: config.ip,
      tokenSet: Boolean(config.token),
      approvalDeadline: this.approvalDeadline,
      tokenUpdatedAt: this.tokenUpdatedAt,
      busy: this.job ? { name: this.job.name, startedAt: this.job.startedAt } : null,
      log: this.logs,
      serverTime: Date.now(),
    };
  }

  private setStatus(status: TVConnectionStatus, message: string, error: string | null = null) {
    this.status = status;
    this.message = message;
    this.error = error;
    if (status !== "awaiting_approval") this.approvalDeadline = null;
  }

  log(level: LogLevel, message: string) {
    this.logs.push({ id: ++this.logId, at: Date.now(), level, message });
    if (this.logs.length > MAX_LOG) this.logs.splice(0, this.logs.length - MAX_LOG);
  }

  get isConnected(): boolean {
    return this.status === "connected" && this.ws?.readyState === WebSocket.OPEN;
  }

  // ─────────────────────── connection ───────────────────────

  /** Close the current socket (if any) and invalidate its callbacks. */
  private teardown() {
    this.generation++;
    const ws = this.ws;
    this.ws = null;
    if (!ws) return;
    ws.removeAllListeners();
    ws.on("error", () => {}); // swallow errors raised while terminating mid-handshake
    try {
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) ws.terminate();
    } catch {
      /* already closed */
    }
  }

  disconnect() {
    this.cancelJob();
    this.teardown();
    this.setStatus("disconnected", "Disconnected");
    this.log("info", "Disconnected");
  }

  async connect(opts: ConnectOptions = {}): Promise<ConnectResult> {
    const config = await getConfig();
    if (!config.ip) {
      const error = "TV IP is not configured. Open Settings first.";
      this.setStatus("disconnected", "Not configured", error);
      return { ok: false, reason: "error", error };
    }

    this.cancelJob();
    this.teardown();
    const generation = this.generation;
    const token = opts.pair ? "" : config.token;

    if (!opts.quiet) {
      this.setStatus(
        "connecting",
        opts.pair ? "Requesting a new pairing…" : `Connecting to ${config.ip}…`,
      );
      this.log("info", opts.pair ? "Starting pairing (no token)" : `Connecting to ${config.ip}`);
    }

    const result = await this.openSocket(generation, config, token, opts);
    if (generation !== this.generation) {
      return { ok: false, reason: "superseded", error: "Superseded by a newer connection" };
    }
    if (result.ok) return result;

    if (result.reason === "rejected" && token && opts.fallback !== false) {
      this.log("warn", "Saved token was not accepted. Asking the TV to show the Allow popup…");
      return this.connect({ ...opts, pair: true, fallback: false, quiet: false });
    }

    if (!opts.quiet) {
      this.log(result.reason === "unreachable" ? "warn" : "error", result.error);
      this.setStatus("disconnected", "Not connected", result.error);
    }
    return result;
  }

  private openSocket(
    generation: number,
    config: TVConfig,
    token: string,
    opts: ConnectOptions,
  ): Promise<ConnectResult> {
    return new Promise((resolve) => {
      const name = Buffer.from(config.appName).toString("base64");
      const url =
        `wss://${config.ip}:8002/api/v2/channels/samsung.remote.control` +
        `?name=${encodeURIComponent(name)}` +
        (token ? `&token=${encodeURIComponent(token)}` : "");

      const ws = new WebSocket(url, {
        rejectUnauthorized: false, // TVs use a self-signed certificate
        handshakeTimeout: opts.handshakeTimeout ?? 5000,
      });
      this.ws = ws;

      let settled = false;
      let opened = false;
      let sawPopup = false;
      let hintTimer: NodeJS.Timeout | undefined;
      let approvalTimer: NodeJS.Timeout | undefined;

      const alive = () => generation === this.generation;
      const finish = (result: ConnectResult) => {
        if (settled) return;
        settled = true;
        clearTimeout(hintTimer);
        clearTimeout(approvalTimer);
        if (!result.ok && alive()) {
          ws.removeAllListeners();
          ws.on("error", () => {});
          try {
            ws.terminate();
          } catch {
            /* ignore */
          }
          if (this.ws === ws) this.ws = null;
        }
        resolve(result);
      };
      /** A rejected token only falls back to pairing if the TV never showed a popup. */
      const rejection = (error: string): ConnectResult =>
        token && !sawPopup
          ? { ok: false, reason: "rejected", error }
          : { ok: false, reason: "denied", error };

      ws.on("open", () => {
        opened = true;
        if (!alive()) return finish({ ok: false, reason: "superseded", error: "superseded" });
        hintTimer = setTimeout(() => {
          if (!alive() || settled) return;
          sawPopup = true;
          this.setStatus("awaiting_approval", "Press “Allow” on your TV screen");
          this.approvalDeadline = Date.now() + APPROVAL_TIMEOUT_MS;
          this.log("warn", "Waiting for you to press Allow on the TV");
        }, POPUP_HINT_DELAY_MS);
        approvalTimer = setTimeout(() => {
          finish({
            ok: false,
            reason: "timeout",
            error: "The TV did not respond to the Allow request in time.",
          });
        }, APPROVAL_TIMEOUT_MS);
      });

      ws.on("message", (data) => {
        if (!alive()) return;
        let res: { event?: string; data?: { token?: string | number }; message?: string };
        try {
          res = JSON.parse(data.toString());
        } catch {
          return;
        }

        switch (res.event) {
          case "ms.channel.connect": {
            this.setStatus("connected", `Connected to ${config.ip}`);
            this.log("success", `Connected to ${config.ip}`);
            const newToken = res.data?.token != null ? String(res.data.token) : "";
            if (newToken && newToken !== config.token) {
              this.tokenUpdatedAt = Date.now();
              this.log("success", `New token received from the TV and saved (${newToken})`);
              updateConfig({ token: newToken }).catch((err) =>
                this.log("error", `Could not save token: ${(err as Error).message}`),
              );
            }
            // From now on, handle socket lifetime events as a live connection.
            ws.on("close", () => {
              if (!alive() || this.status !== "connected") return;
              this.cancelJob();
              this.ws = null;
              this.setStatus("disconnected", "Connection to the TV was closed");
              this.log("warn", "The TV closed the connection (it may have turned off)");
            });
            ws.on("error", (err) => this.log("error", `Socket error: ${err.message}`));
            finish({ ok: true });
            break;
          }
          case "ms.channel.unauthorized":
            finish(rejection("The TV refused this client (Deny was pressed or the token is invalid)."));
            break;
          case "ms.channel.timeOut":
            finish(
              token && !sawPopup
                ? { ok: false, reason: "rejected", error: "The TV timed out." }
                : { ok: false, reason: "timeout", error: "The Allow popup timed out on the TV." },
            );
            break;
          case "ms.error":
            this.log("error", `TV error: ${res.data ? JSON.stringify(res.data) : (res.message ?? "unknown")}`);
            break;
          default:
            break;
        }
      });

      ws.on("error", (err: NodeJS.ErrnoException) => {
        if (!alive()) return finish({ ok: false, reason: "superseded", error: "superseded" });
        if (err.code && UNREACHABLE_CODES.has(err.code)) {
          return finish({
            ok: false,
            reason: "unreachable",
            error: `Cannot reach the TV at ${config.ip} (${err.code}). Is it on? Try Wake.`,
          });
        }
        if (/Opening handshake has timed out/i.test(err.message)) {
          return finish({
            ok: false,
            reason: "unreachable",
            error: `The TV at ${config.ip} did not answer. Is it on? Try Wake.`,
          });
        }
        if (/Unexpected server response|invalid status code/i.test(err.message)) {
          return finish(rejection(`The TV rejected the connection (${err.message}).`));
        }
        finish({ ok: false, reason: "error", error: `Connection error: ${err.message}` });
      });

      ws.on("close", () => {
        if (!alive()) return finish({ ok: false, reason: "superseded", error: "superseded" });
        if (!opened) {
          return finish({
            ok: false,
            reason: "unreachable",
            error: `Could not open a connection to ${config.ip}.`,
          });
        }
        finish(rejection("The TV closed the connection before pairing finished."));
      });
    });
  }

  /** Connects with the saved token. Falls back to the Allow popup if the token is rejected. */
  connectInBackground(opts: ConnectOptions = {}) {
    void this.connect(opts).catch((err) => this.log("error", `Connect failed: ${(err as Error).message}`));
  }

  // ─────────────────────────── wake ───────────────────────────

  async wake(): Promise<void> {
    if (this.waking) return;
    const config = await getConfig();
    if (!config.mac || !config.ip) {
      const error = "Set the TV IP and MAC address in Settings to use Wake.";
      this.log("error", error);
      this.setStatus("disconnected", "Not configured", error);
      return;
    }

    this.waking = true;
    this.cancelJob();
    this.teardown();
    this.setStatus("waking", "Sending Wake-on-LAN magic packets…");
    this.log("info", "Sending Wake-on-LAN magic packets");

    try {
      for (let i = 0; i < 4; i++) {
        await this.sendMagicPacket(config);
        await sleep(350);
      }

      const attempts = 12;
      for (let attempt = 1; attempt <= attempts; attempt++) {
        this.setStatus("waking", `Waiting for the TV to boot… (${attempt}/${attempts})`);
        await sleep(1500);
        const result = await this.connect({ quiet: true, handshakeTimeout: 2500 });
        if (result.ok) return;
        if (result.reason !== "unreachable" && result.reason !== "error") {
          // The TV is up but the pairing failed or was denied. Surface that instead of retrying.
          this.log("error", result.error);
          this.setStatus("disconnected", "Not connected", result.error);
          return;
        }
        this.teardown();
      }
      const error = "The TV did not respond. If you just turned it off, wait ~5 seconds and press Wake again.";
      this.log("error", error);
      this.setStatus("disconnected", "Not connected", error);
    } catch (err) {
      const error = `Wake failed: ${(err as Error).message}`;
      this.log("error", error);
      this.setStatus("disconnected", "Not connected", error);
    } finally {
      this.waking = false;
    }
  }

  wakeInBackground() {
    void this.wake();
  }

  private sendMagicPacket(config: TVConfig): Promise<void> {
    return new Promise((resolve, reject) => {
      const macBytes = Buffer.from(config.mac.split(":").map((h) => parseInt(h, 16)));
      const packet = Buffer.alloc(102);
      packet.fill(0xff, 0, 6);
      for (let i = 1; i <= 16; i++) macBytes.copy(packet, i * 6);

      const socket = dgram.createSocket("udp4");
      socket.once("error", (err) => {
        socket.close();
        reject(err);
      });
      socket.bind(() => {
        socket.setBroadcast(true);
        const targets = [config.broadcast, config.ip].filter(Boolean);
        let pending = targets.length;
        let failure: Error | null = null;
        for (const target of targets) {
          socket.send(packet, 0, packet.length, 9, target, (err) => {
            if (err) failure = err;
            if (--pending === 0) {
              socket.close();
              if (failure) reject(failure);
              else resolve();
            }
          });
        }
      });
    });
  }

  // ─────────────────────── remote control ───────────────────────

  private requireOpenSocket(): WebSocket {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || this.status !== "connected") {
      throw new TVError("Not connected to the TV", "not_connected");
    }
    return this.ws;
  }

  requireConnected() {
    this.requireOpenSocket();
  }

  sendKey(key: string, cmd: "Click" | "Press" | "Release" = "Click") {
    const ws = this.requireOpenSocket();
    ws.send(
      JSON.stringify({
        method: "ms.remote.control",
        params: { Cmd: cmd, DataOfCmd: key, Option: "false", TypeOfRemote: "SendRemoteKey" },
      }),
    );
  }

  sendText(text: string) {
    const ws = this.requireOpenSocket();
    ws.send(
      JSON.stringify({
        method: "ms.remote.control",
        params: {
          Cmd: Buffer.from(text).toString("base64"),
          DataOfCmd: "base64",
          TypeOfRemote: "SendInputString",
        },
      }),
    );
  }

  async sendKeyRepeated(key: string, count: number, delay: number) {
    this.requireOpenSocket();
    for (let i = 0; i < count; i++) {
      this.sendKey(key);
      if (i < count - 1) await sleep(delay);
    }
  }

  async power() {
    this.sendKey("KEY_POWER");
    this.log("warn", "Power key sent. Wait ~5 seconds before pressing Wake.");
    await sleep(250);
    this.cancelJob();
    this.teardown();
    this.setStatus("disconnected", "TV is powering off");
  }

  // ───────────────────────── sequences ─────────────────────────

  cancelJob() {
    if (this.job) {
      this.job.abort.abort();
      this.log("warn", `Stopped "${this.job.name}"`);
      this.job = null;
    }
  }

  /** Runs steps one after another. Rejects if another sequence is already running. */
  async runSteps(name: string, steps: MacroStep[], delay = 400) {
    this.requireOpenSocket();
    if (this.job) throw new TVError(`"${this.job.name}" is still running`, "busy");

    const abort = new AbortController();
    const job = { name, startedAt: Date.now(), abort };
    this.job = job;
    this.log("info", `Running "${name}" (${steps.length} steps)`);

    try {
      for (let i = 0; i < steps.length; i++) {
        if (abort.signal.aborted) return;
        const step = steps[i];
        if (step.type === "wait") {
          await sleep(step.ms, abort.signal);
          continue;
        }
        if (step.type === "key") this.sendKey(step.key);
        else this.sendText(step.text);
        // Pause between actions unless an explicit wait follows (or this was the last step).
        const next = steps[i + 1];
        if (next && next.type !== "wait") await sleep(delay, abort.signal);
      }
      if (!abort.signal.aborted) this.log("success", `Finished "${name}"`);
    } finally {
      if (this.job === job) this.job = null;
    }
  }

  async runMacroText(name: string, stepsText: string, delay: number) {
    const parsed = parseSteps(stepsText);
    if (parsed.error) throw new TVError(parsed.error, "invalid");
    await this.runSteps(name, parsed.steps, delay);
  }
}

// One client per server process, kept across hot reloads.
const GLOBAL_KEY = Symbol.for("samsung-tv.client");

export function getClient(): TVClient {
  const g = globalThis as Record<symbol, TVClient | undefined>;
  if (!g[GLOBAL_KEY]) {
    const client = new TVClient();
    g[GLOBAL_KEY] = client;
    // Like the CLI: connect as soon as the server starts using the TV.
    client.connectInBackground();
  }
  return g[GLOBAL_KEY]!;
}
