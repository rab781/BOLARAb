import { Suspense } from "react";
import type { Metadata } from "next";

import { LeagueView, LeagueViewSkeleton } from "@/components/match/LeagueView";

export const metadata: Metadata = {
  title: "Kompetisi",
};

export default function LeaguePage({ params }: PageProps<"/liga/[slug]">) {
  // params dibaca di dalam Suspense agar kerangka halaman tetap bisa di-prerender (cacheComponents).
  return (
    <div className="mx-auto max-w-2xl">
      <Suspense fallback={<LeagueViewSkeleton />}>
        {params.then(({ slug }) => (
          <LeagueView key={slug} slug={slug} />
        ))}
      </Suspense>
    </div>
  );
}
