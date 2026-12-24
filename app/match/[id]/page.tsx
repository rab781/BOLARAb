import { Suspense } from "react";
import type { Metadata } from "next";

import { WatchSkeleton } from "@/components/player/WatchSkeleton";
import { WatchView } from "@/components/player/WatchView";

export const metadata: Metadata = {
  title: "Tonton",
};

export default function MatchPage({ params }: PageProps<"/match/[id]">) {
  // params dibaca di dalam Suspense agar kerangka halaman tetap bisa di-prerender (cacheComponents).
  return (
    <div className="mx-auto max-w-7xl has-data-theater:max-w-none">
      <Suspense fallback={<WatchSkeleton />}>
        {params.then(({ id }) => (
          <WatchView key={id} id={id} />
        ))}
      </Suspense>
    </div>
  );
}
