import { Skeleton } from "@/components/ui/Skeleton";

export function WatchSkeleton() {
  return (
    <div className="flex flex-col gap-5" role="status">
      <span className="sr-only">Memuat laga…</span>
      <div className="flex flex-col items-center gap-3 py-2">
        <Skeleton className="h-4 w-40" />
        <div className="flex w-full items-center justify-between gap-3">
          <Skeleton className="size-14 rounded-full" />
          <Skeleton className="h-12 w-28" />
          <Skeleton className="size-14 rounded-full" />
        </div>
      </div>
      <Skeleton className="aspect-video w-full rounded-card" />
    </div>
  );
}
