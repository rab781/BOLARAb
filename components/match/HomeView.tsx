"use client";

import { useState } from "react";

import { nextPlayableMatch } from "@/lib/league-order";
import { formatKickoff } from "@/lib/time";
import { useMatches } from "@/hooks/useMatches";
import { useNow } from "@/hooks/useNow";
import { MatchSection } from "@/components/match/MatchSection";
import { Toggle } from "@/components/ui/Toggle";

export function HomeView() {
  const [showLocked, setShowLocked] = useState(false);
  const now = useNow(30_000);
  const live = useMatches("live");
  const upcoming = useMatches("upcoming");

  const next = upcoming.data ? nextPlayableMatch(upcoming.data.data, now) : null;
  const nextText = next
    ? `Berikutnya: ${next.match.home.name} vs ${next.match.away.name}, ${formatKickoff(next.match.kickoff)} WIB.`
    : "Belum ada laga lain yang bisa ditonton hari ini.";

  return (
    <div className="flex flex-col gap-8">
      <MatchSection
        title="Sedang live"
        query={live}
        now={now}
        showLocked={showLocked}
        emptyTitle="Tidak ada laga live saat ini"
        emptyDetail={nextText}
      />
      <MatchSection
        title="Nanti hari ini"
        query={upcoming}
        now={now}
        showLocked={showLocked}
        emptyTitle="Tidak ada laga lagi hari ini"
      />
      <div className="border-t border-line pt-1">
        <Toggle
          label="Tampilkan laga yang tidak tersedia di paket gratis"
          checked={showLocked}
          onChange={setShowLocked}
        />
      </div>
    </div>
  );
}
