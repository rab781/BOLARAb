import { Skeleton } from "@/components/ui/Skeleton";

export function WatchSkeleton() {
  return (
    <div
      className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-x-8"
      role="status"
    >
      <span className="sr-only">Memuat laga…</span>
      <div className="flex flex-col items-center gap-3 py-2 lg:col-start-1">
        <Skeleton className="h-4 w-40" />
        <div className="flex w-full items-center justify-between gap-3">
          <Skeleton shape="circle" className="size-14" />
          <Skeleton className="h-12 w-28" />
          <Skeleton shape="circle" className="size-14" />
        </div>
      </div>
      <Skeleton shape="card" className="aspect-video w-full lg:col-start-1" />
      <Skeleton
        shape="card"
        className="hidden lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:block"
      />
    </div>
  );
}
