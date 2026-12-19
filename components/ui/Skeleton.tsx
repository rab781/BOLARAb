import { cn } from "@/lib/cn";

type SkeletonProps = {
  className?: string;
};

/** Blok abu-abu saat memuat. Dekoratif: pembaca layar memakai teks status di induknya. */
export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn("rounded-control bg-line motion-safe:animate-pulse", className)}
    />
  );
}
