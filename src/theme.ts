import { useState } from "react";

export type Theme = "light" | "dark";

const STORAGE_KEY = "reciperush-theme";

function systemTheme(): Theme {
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function readTheme(): Theme {
  const stored = localStorage.getItem(STORAGE_KEY);
  return stored === "dark" || stored === "light" ? stored : systemTheme();
}

let fadeTimer: number | undefined;
const FADE_MS = 320;

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(readTheme);

  const toggleTheme = () => {
    const next: Theme = theme === "light" ? "dark" : "light";
    setTheme(next);
    localStorage.setItem(STORAGE_KEY, next);
    const root = document.documentElement;
    root.dataset.theme = next;
    window.clearTimeout(fadeTimer);
    root.classList.add("theme-fade");
    fadeTimer = window.setTimeout(() => root.classList.remove("theme-fade"), FADE_MS);
  };

  return { theme, toggleTheme };
}