"use client";

import { useEffect } from "react";
import { features } from "@/config/site";
import { syncPendingResults } from "@/hooks/useSaveResult";
import { toast } from "@/lib/client/alerts";

let deferredPrompt: (Event & { prompt: () => Promise<void>; userChoice?: Promise<{ outcome: string }> }) | null = null;
const listeners = new Set<() => void>();
export const canInstall = () => !!deferredPrompt;
export const onInstallChange = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
export async function promptInstall() {
  if (!deferredPrompt) return false;
  await deferredPrompt.prompt();
  deferredPrompt = null;
  listeners.forEach((f) => f());
  return true;
}

/** Registers the service worker, captures the install prompt and syncs offline results. */
export function PwaManager() {
  useEffect(() => {
    if (!features.pwa || process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      deferredPrompt = e as typeof deferredPrompt;
      listeners.forEach((f) => f());
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    const onOnline = () =>
      syncPendingResults().then((n) => {
        if (n > 0) toast(`${n} offline result${n > 1 ? "s" : ""} saved`, "success");
      });
    window.addEventListener("online", onOnline);
    if (navigator.onLine) void onOnline();
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("online", onOnline);
    };
  }, []);
  return null;
}
