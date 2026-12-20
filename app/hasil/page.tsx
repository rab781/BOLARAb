import { Suspense } from "react";
import type { Metadata } from "next";

import { DateStripSkeleton } from "@/components/match/DateStrip";
import { DayList } from "@/components/match/DayList";

export const metadata: Metadata = { title: "Hasil" };

export default function ResultsPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="sr-only">Hasil laga</h1>
      {/* useSearchParams (?tanggal) wajib di dalam Suspense agar kerangka halaman tetap statis. */}
      <Suspense fallback={<DateStripSkeleton count={8} />}>
        <DayList status="finished" />
      </Suspense>
    </div>
  );
}
