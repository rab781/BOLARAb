// Favorit menyusul di Fase 4 (task.md T4.5); tab tidak ditampilkan sebelum halamannya ada.
export const NAV_ITEMS = [
  { href: "/", label: "Live" },
  { href: "/jadwal", label: "Jadwal" },
  { href: "/hasil", label: "Hasil" },
] as const;

export function isActivePath(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}
