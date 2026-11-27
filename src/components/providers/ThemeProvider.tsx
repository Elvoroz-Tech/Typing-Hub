"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { THEME_KEY } from "@/lib/client/theme";

type Theme = "light" | "dark" | "system";
const Ctx = createContext<{ theme: Theme; resolved: "light" | "dark"; setTheme: (t: Theme) => void; toggle: () => void }>({
  theme: "system",
  resolved: "light",
  setTheme: () => {},
  toggle: () => {},
});

const KEY = THEME_KEY;

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("system");
  const [resolved, setResolved] = useState<"light" | "dark">("light");

  const apply = useCallback((t: Theme) => {
    const dark = t === "dark" || (t === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", dark);
    setResolved(dark ? "dark" : "light");
  }, []);

  useEffect(() => {
    let saved: Theme = "system";
    try {
      saved = (localStorage.getItem(KEY) as Theme) || "system";
    } catch {}
    setThemeState(saved);
    apply(saved);
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const on = () => {
      try {
        if ((localStorage.getItem(KEY) || "system") === "system") apply("system");
      } catch {}
    };
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [apply]);

  const setTheme = useCallback(
    (t: Theme) => {
      setThemeState(t);
      try {
        localStorage.setItem(KEY, t);
      } catch {}
      apply(t);
    },
    [apply],
  );

  const toggle = useCallback(() => setTheme(resolved === "dark" ? "light" : "dark"), [resolved, setTheme]);

  return <Ctx.Provider value={{ theme, resolved, setTheme, toggle }}>{children}</Ctx.Provider>;
}

export const useTheme = () => useContext(Ctx);
