import { Suspense } from "react";
import type { Metadata } from "next";

import { DateStripSkeleton } from "@/components/match/DateStrip";
import { DayList } from "@/components/match/DayList";

export const metadata: Metadata = { title: "Jadwal" };

export default function SchedulePage() {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="sr-only">Jadwal laga</h1>
      {/* useSearchParams (?tanggal) wajib di dalam Suspense agar kerangka halaman tetap statis. */}
      <Suspense fallback={<DateStripSkeleton count={6} />}>
        <DayList status="upcoming" />
      </Suspense>
    </div>
  );
}
