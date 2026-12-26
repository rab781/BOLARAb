import Link from "next/link";

import { NavLinks } from "@/components/layout/NavLinks";
import { ThemeToggle } from "@/components/layout/ThemeToggle";

export function Header() {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-bg/90 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-4 px-4">
        <Link
          href="/"
          className="font-score text-2xl font-bold tracking-wide"
          aria-label="BOLARAb, ke beranda"
        >
          BOLARAb
        </Link>
        <div className="flex items-center gap-1">
          <nav aria-label="Navigasi utama" className="relative hidden sm:block">
            <NavLinks variant="top" />
          </nav>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
