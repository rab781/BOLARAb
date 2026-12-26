// Tema terang/gelap (task.md T5.2). Bawaan gelap (design.md §7); hanya pilihan terang yang disimpan.
// Atribut data-theme di <html> adalah sumber kebenaran. public/theme.js memasangnya sebelum
// halaman digambar.

import { THEME_COLOR, THEME_COLOR_LIGHT } from "@/lib/site";

export type Theme = "dark" | "light";

export const THEME_KEY = "bolarab:tema";

const listeners = new Set<() => void>();

export function getTheme(): Theme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

function applyTheme(theme: Theme) {
  if (theme === "light") document.documentElement.dataset.theme = "light";
  else delete document.documentElement.dataset.theme;
  listeners.forEach((listener) => listener());
}

export function setTheme(theme: Theme) {
  try {
    if (theme === "light") window.localStorage.setItem(THEME_KEY, "light");
    else window.localStorage.removeItem(THEME_KEY);
  } catch {
    // Penyimpanan diblokir atau penuh: tema berlaku sampai halaman dimuat ulang.
  }
  applyTheme(theme);
}

/** Event "storage" hanya datang dari tab lain; key null berarti seluruh penyimpanan dihapus. */
function handleStorage(event: StorageEvent) {
  if (event.key === THEME_KEY || event.key === null) {
    applyTheme(event.newValue === "light" ? "light" : "dark");
  }
}

export function subscribeTheme(listener: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", handleStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", handleStorage);
  };
}

/**
 * Warna bilah browser di HP mengikuti tema. Next memasang ulang <meta theme-color> setiap pindah
 * halaman, jadi <head> diawasi. Mengembalikan fungsi untuk berhenti.
 */
export function syncThemeColor(theme: Theme): () => void {
  const color = theme === "light" ? THEME_COLOR_LIGHT : THEME_COLOR;
  const apply = () => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta && meta.getAttribute("content") !== color) meta.setAttribute("content", color);
  };
  apply();
  const observer = new MutationObserver(apply);
  observer.observe(document.head, { childList: true, subtree: true, attributeFilter: ["content"] });
  return () => observer.disconnect();
}
