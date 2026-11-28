"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { ApiRequestError, tvApi } from "@/lib/tv/client-api";
import type { TVConfig, TVStatus } from "@/lib/tv/types";

interface TVContextValue {
  status: TVStatus | null;
  /** The remote server itself (not the TV) cannot be reached. */
  serverOffline: boolean;
  connected: boolean;
  config: TVConfig | null;
  refresh: () => Promise<void>;
  press: (key: string) => void;
  pressMany: (key: string, count: number) => void;
  sendText: (text: string, enter?: boolean) => Promise<boolean>;
  connection: (action: "connect" | "pair" | "disconnect" | "wake" | "power") => Promise<void>;
  runMacro: (id: string) => Promise<void>;
  runAdhocMacro: (steps: string, delay: number, name?: string) => Promise<boolean>;
  stopMacro: () => Promise<void>;
  youtube: (query: string, mode: "direct" | "home") => Promise<void>;
  saveConfig: (patch: Partial<TVConfig>) => Promise<TVConfig | null>;
}

const TVContext = createContext<TVContextValue | null>(null);

export function useTV(): TVContextValue {
  const ctx = useContext(TVContext);
  if (!ctx) throw new Error("useTV must be used inside <TVProvider>");
  return ctx;
}

const FAST_POLL_MS = 900;
const SLOW_POLL_MS = 3500;

export function TVProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<TVStatus | null>(null);
  const [config, setConfig] = useState<TVConfig | null>(null);
  const [serverOffline, setServerOffline] = useState(false);

  const statusRef = useRef<TVStatus | null>(null);
  const lastTokenToast = useRef<number | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const applyStatus = useCallback((next: TVStatus) => {
    statusRef.current = next;
    setStatus(next);
    setServerOffline(false);

    // First load only remembers the value; later changes are real "new token" events.
    if (lastTokenToast.current === null) {
      lastTokenToast.current = next.tokenUpdatedAt ?? 0;
    } else if (next.tokenUpdatedAt && next.tokenUpdatedAt !== lastTokenToast.current) {
      lastTokenToast.current = next.tokenUpdatedAt;
      toast.success("New token received and saved", {
        description: "The TV approved this remote. You won't be asked again.",
      });
      tvApi.getConfig().then(setConfig).catch(() => {});
    }
  }, []);

  const refresh = useCallback(async () => {
    try {
      applyStatus(await tvApi.status());
    } catch {
      setServerOffline(true);
    }
  }, [applyStatus]);

  // Poll faster while something is changing (connecting, waking, Allow popup, macro running).
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;

    const tick = async () => {
      if (stopped) return;
      if (!document.hidden) await refresh();
      const s = statusRef.current;
      const active = !!s && (s.status !== "connected" && s.status !== "disconnected" ? true : !!s.busy);
      timer = setTimeout(tick, active ? FAST_POLL_MS : SLOW_POLL_MS);
    };
    const onVisible = () => {
      if (!document.hidden) {
        clearTimeout(timer);
        void tick();
      }
    };

    void tick();
    tvApi.getConfig().then(setConfig).catch(() => {});
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  const reportError = useCallback(
    (err: unknown) => {
      const e = err as ApiRequestError;
      if (e.code === "not_connected") {
        toast.error("Not connected to the TV", {
          id: "tv-not-connected",
          description: "Connect or Wake the TV first.",
          action: { label: "Connect", onClick: () => void tvApi.connection("connect").then(applyStatus) },
        });
        void refresh();
        return;
      }
      toast.error(e.message ?? "Something went wrong", { id: "tv-error" });
    },
    [applyStatus, refresh],
  );

  // Keys are sent strictly in the order they were pressed.
  const enqueue = useCallback(
    (job: () => Promise<unknown>) => {
      queue.current = queue.current.then(job).catch(reportError);
    },
    [reportError],
  );

  const press = useCallback((key: string) => enqueue(() => tvApi.key(key)), [enqueue]);
  const pressMany = useCallback(
    (key: string, count: number) => enqueue(() => tvApi.key(key, count)),
    [enqueue],
  );

  const sendText = useCallback(
    async (text: string, enter = false) => {
      try {
        await tvApi.text(text, enter);
        return true;
      } catch (err) {
        reportError(err);
        return false;
      }
    },
    [reportError],
  );

  const connection = useCallback(
    async (action: "connect" | "pair" | "disconnect" | "wake" | "power") => {
      try {
        applyStatus(await tvApi.connection(action));
      } catch (err) {
        reportError(err);
      }
    },
    [applyStatus, reportError],
  );

  const runMacro = useCallback(
    async (id: string) => {
      try {
        applyStatus(await tvApi.macro({ id }));
      } catch (err) {
        reportError(err);
      }
    },
    [applyStatus, reportError],
  );

  const runAdhocMacro = useCallback(
    async (steps: string, delay: number, name?: string) => {
      try {
        applyStatus(await tvApi.macro({ steps, delay, name }));
        return true;
      } catch (err) {
        reportError(err);
        return false;
      }
    },
    [applyStatus, reportError],
  );

  const stopMacro = useCallback(async () => {
    try {
      applyStatus(await tvApi.stopMacro());
    } catch (err) {
      reportError(err);
    }
  }, [applyStatus, reportError]);

  const youtube = useCallback(
    async (query: string, mode: "direct" | "home") => {
      try {
        applyStatus(await tvApi.youtube(query, mode));
      } catch (err) {
        reportError(err);
      }
    },
    [applyStatus, reportError],
  );

  const saveConfig = useCallback(
    async (patch: Partial<TVConfig>) => {
      try {
        const next = await tvApi.saveConfig(patch);
        setConfig(next);
        void refresh();
        return next;
      } catch (err) {
        reportError(err);
        return null;
      }
    },
    [refresh, reportError],
  );

  const value = useMemo<TVContextValue>(
    () => ({
      status,
      serverOffline,
      connected: status?.status === "connected",
      config,
      refresh,
      press,
      pressMany,
      sendText,
      connection,
      runMacro,
      runAdhocMacro,
      stopMacro,
      youtube,
      saveConfig,
    }),
    [
      status,
      serverOffline,
      config,
      refresh,
      press,
      pressMany,
      sendText,
      connection,
      runMacro,
      runAdhocMacro,
      stopMacro,
      youtube,
      saveConfig,
    ],
  );

  return <TVContext.Provider value={value}>{children}</TVContext.Provider>;
}
