"use client";

/**
 * Browser fetch wrapper.
 * - Always same-origin with cookies.
 * - On 401 AUTH_REQUIRED it tries ONE silent refresh, then retries.
 * - Returns { ok, status, data } — never throws on HTTP errors.
 */
export interface ApiResult<T> {
  ok: boolean;
  status: number;
  data: T & { success?: boolean; message?: string; code?: string };
}

let refreshing: Promise<boolean> | null = null;

async function refresh(kind: "user" | "admin"): Promise<boolean> {
  if (!refreshing) {
    const url = kind === "admin" ? "/api/admin/auth/refresh" : "/api/user/auth/refresh";
    refreshing = fetch(url, { method: "POST", credentials: "same-origin" })
      .then((r) => r.ok)
      .catch(() => false)
      .finally(() => setTimeout(() => (refreshing = null), 50));
  }
  return refreshing;
}

export async function api<T = Record<string, unknown>>(
  path: string,
  opts: { method?: string; body?: unknown; form?: FormData; signal?: AbortSignal; retry?: boolean } = {},
): Promise<ApiResult<T>> {
  const method = opts.method || (opts.body || opts.form ? "POST" : "GET");
  const init: RequestInit = { method, credentials: "same-origin", signal: opts.signal, headers: {} };
  if (opts.form) init.body = opts.form;
  else if (opts.body !== undefined) {
    init.body = JSON.stringify(opts.body);
    (init.headers as Record<string, string>)["Content-Type"] = "application/json";
  }
  let res: Response;
  try {
    res = await fetch(path, init);
  } catch {
    return { ok: false, status: 0, data: { message: "You appear to be offline. Check your connection and try again." } as T & { message: string } };
  }
  let data: ApiResult<T>["data"];
  try {
    data = await res.json();
  } catch {
    data = { message: res.ok ? "" : `Request failed (${res.status})` } as ApiResult<T>["data"];
  }
  const isAuthErr = res.status === 401 && (data?.code === "AUTH_REQUIRED" || data?.code === "ADMIN_AUTH_REQUIRED");
  if (isAuthErr && opts.retry !== false && !path.includes("/refresh") && !path.endsWith("/login")) {
    const kind = path.startsWith("/api/admin") ? "admin" : "user";
    if (await refresh(kind)) return api<T>(path, { ...opts, retry: false });
  }
  return { ok: res.ok, status: res.status, data };
}
