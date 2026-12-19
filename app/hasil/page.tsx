import type { Metadata } from "next";

import { DayList } from "@/components/match/DayList";

export const metadata: Metadata = { title: "Hasil" };

export default function ResultsPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="sr-only">Hasil laga</h1>
      <DayList
        status="finished"
        title="Hasil hari ini"
        emptyTitle="Belum ada laga yang selesai hari ini"
      />
    </div>
  );
}
