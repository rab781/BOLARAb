import { NavLinks } from "@/components/layout/NavLinks";

/** Nav bawah khusus HP (design.md §6.1). Padding bawah untuk home indicator iPhone. */
export function BottomNav() {
  return (
    <nav
      aria-label="Navigasi bawah"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden"
    >
      <NavLinks variant="bottom" />
    </nav>
  );
}
