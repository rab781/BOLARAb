"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/cn";

import { isActivePath, NAV_ITEMS } from "./nav-items";

type Variant = "top" | "bottom";

type NavLinksProps = {
  variant: Variant;
};

/**
 * usePathname di rute dinamis (/match/[id]) hanya diketahui saat request. Suspense membuat
 * tautan tetap ada di kerangka prerender; penanda tab aktif menyusul (cacheComponents).
 */
export function NavLinks({ variant }: NavLinksProps) {
  return (
    <Suspense fallback={<NavList variant={variant} pathname={null} />}>
      <ActiveNavList variant={variant} />
    </Suspense>
  );
}

function ActiveNavList({ variant }: NavLinksProps) {
  return <NavList variant={variant} pathname={usePathname()} />;
}

function NavList({ variant, pathname }: NavLinksProps & { pathname: string | null }) {
  return (
    <ul className={cn("flex", variant === "bottom" ? "w-full" : "gap-1")}>
      {NAV_ITEMS.map((item) => {
        const isActive = pathname !== null && isActivePath(pathname, item.href);
        return (
          <li key={item.href} className={cn(variant === "bottom" && "flex-1")}>
            <Link
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "relative flex min-h-11 items-center justify-center font-medium transition-colors",
                variant === "top" && "rounded-control px-3 text-sm hover:bg-surface",
                variant === "bottom" && "h-14 text-sm",
                isActive ? "text-fg" : "text-muted hover:text-fg",
              )}
            >
              {item.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute h-0.5 rounded-full bg-accent",
                    variant === "bottom" ? "inset-x-6 top-0" : "inset-x-3 -bottom-1.5",
                  )}
                />
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
