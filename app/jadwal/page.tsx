import type { Metadata } from "next";

import { DayList } from "@/components/match/DayList";

export const metadata: Metadata = { title: "Jadwal" };

export default function SchedulePage() {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="sr-only">Jadwal laga</h1>
      <DayList
        status="upcoming"
        title="Jadwal hari ini"
        emptyTitle="Tidak ada laga lagi hari ini"
      />
    </div>
  );
}
