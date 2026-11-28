import type { ApiError, TVConfig, TVStatus } from "./types";

export class ApiRequestError extends Error {
  constructor(
    message: string,
    public code?: string,
    public httpStatus?: number,
  ) {
    super(message);
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      cache: "no-store",
      ...init,
      headers: { "Content-Type": "application/json", ...init?.headers },
    });
  } catch {
    throw new ApiRequestError("Cannot reach the remote server. Check your Wi-Fi.", "network");
  }
  const data = (await res.json().catch(() => ({}))) as T & Partial<ApiError>;
  if (!res.ok) throw new ApiRequestError(data.error ?? `Request failed (${res.status})`, data.code, res.status);
  return data;
}

const post = <T>(url: string, body: unknown) => request<T>(url, { method: "POST", body: JSON.stringify(body) });

export const tvApi = {
  status: (signal?: AbortSignal) => request<TVStatus>("/api/tv/status", { signal }),
  connection: (action: "connect" | "pair" | "disconnect" | "wake" | "power") =>
    post<TVStatus>("/api/tv/connection", { action }),
  key: (key: string, count = 1, delay?: number) => post<{ ok: true }>("/api/tv/key", { key, count, delay }),
  text: (text: string, enter = false) => post<{ ok: true }>("/api/tv/text", { text, enter }),
  macro: (body: { id: string } | { name?: string; steps: string; delay?: number }) =>
    post<TVStatus>("/api/tv/macro", body),
  stopMacro: () => request<TVStatus>("/api/tv/macro", { method: "DELETE" }),
  youtube: (query: string, mode: "direct" | "home") => post<TVStatus>("/api/tv/youtube", { query, mode }),
  getConfig: () => request<TVConfig>("/api/tv/config"),
  saveConfig: (patch: Partial<TVConfig>) =>
    request<TVConfig>("/api/tv/config", { method: "PUT", body: JSON.stringify(patch) }),
};
