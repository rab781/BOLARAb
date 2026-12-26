"use client";

import { useEffect, useSyncExternalStore } from "react";

import { getTheme, setTheme, subscribeTheme, syncThemeColor } from "@/lib/theme";

const getServerTheme = () => "dark" as const;

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribeTheme, getTheme, getServerTheme);
  const isLight = theme === "light";

  useEffect(() => syncThemeColor(theme), [theme]);

  return (
    <button
      type="button"
      aria-label="Tema terang"
      aria-pressed={isLight}
      onClick={() => setTheme(isLight ? "dark" : "light")}
      className="inline-flex size-11 shrink-0 items-center justify-center rounded-control text-muted transition-colors hover:text-fg"
    >
      {/* Ikon dipilih lewat CSS agar sudah benar sebelum hydrate. */}
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-5"
      >
        <g className="light:hidden">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21M5.6 5.6l1.1 1.1M17.3 17.3l1.1 1.1M5.6 18.4l1.1-1.1M17.3 6.7l1.1-1.1" />
        </g>
        <path
          className="hidden light:block"
          d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"
        />
      </svg>
    </button>
  );
}
