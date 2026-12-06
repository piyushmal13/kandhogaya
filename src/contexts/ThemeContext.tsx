import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type ThemeMode = "system" | "obsidian" | "pearl";
export type ResolvedTheme = "obsidian" | "pearl";

export interface ThemeContextValue {
  mode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  theme: ResolvedTheme;
  setMode: (next: ThemeMode) => void;
  setTheme: (next: ThemeMode) => void;
  cycleMode: () => void;
}

const STALE_THEME_KEYS = ["ifx_theme_mode", "ifx_theme_v1"] as const;

const ThemeContext = createContext<ThemeContextValue>({
  mode: "system",
  resolvedTheme: "obsidian",
  theme: "obsidian",
  setMode: () => {},
  setTheme: () => {},
  cycleMode: () => {},
});

function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return "obsidian";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "obsidian" : "pearl";
}

function applyThemeToDom(resolved: ResolvedTheme) {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-theme", resolved);
  document.documentElement.style.colorScheme = resolved === "obsidian" ? "dark" : "light";
  const themeMeta = document.querySelector('meta[name="theme-color"]:not([media])');
  if (themeMeta) {
    themeMeta.setAttribute("content", resolved === "obsidian" ? "#05070B" : "#F5F7FB");
  }
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() => getSystemTheme());

  useEffect(() => {
    try {
      for (const key of STALE_THEME_KEYS) {
        window.localStorage.removeItem(key);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    applyThemeToDom(resolvedTheme);
  }, [resolvedTheme]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = (ev: MediaQueryListEvent) => {
      setResolvedTheme(ev.matches ? "obsidian" : "pearl");
    };
    setResolvedTheme(mq.matches ? "obsidian" : "pearl");
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", handleChange);
      return () => mq.removeEventListener("change", handleChange);
    }
    mq.addListener(handleChange);
    return () => mq.removeListener(handleChange);
  }, []);

  // Theme stays locked to device OS dark/light preference.
  const noopSetMode = useCallback((_next: ThemeMode) => {}, []);
  const noopCycleMode = useCallback(() => {}, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode: "system",
      resolvedTheme,
      theme: resolvedTheme,
      setMode: noopSetMode,
      setTheme: noopSetMode,
      cycleMode: noopCycleMode,
    }),
    [resolvedTheme, noopSetMode, noopCycleMode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => useContext(ThemeContext);
