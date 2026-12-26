"use client";

import { useState } from "react";

import { isQuotaExhaustedIn } from "@/lib/api-client";
import { nextPlayableMatch } from "@/lib/league-order";
import { livePollInterval } from "@/lib/polling";
import { formatKickoff } from "@/lib/time";
import { useMatches } from "@/hooks/useMatches";
import { useNow } from "@/hooks/useNow";
import { MatchSection } from "@/components/match/MatchSection";
import { QuotaBanner } from "@/components/states/QuotaBanner";
import { Toggle } from "@/components/ui/Toggle";

export function HomeView() {
  const [showLocked, setShowLocked] = useState(false);
  const now = useNow(30_000);
  const upcoming = useMatches("upcoming");
  const live = useMatches("live", undefined, {
    refetchIntervalMs: (liveGroups) => livePollInterval(liveGroups, upcoming.data?.data, now),
  });

  const next = upcoming.data ? nextPlayableMatch(upcoming.data.data, now) : null;
  const nextText = next
    ? `Berikutnya: ${next.match.home.name} vs ${next.match.away.name}, ${formatKickoff(next.match.kickoff)} WIB.`
    : "Belum ada laga lain yang bisa ditonton hari ini.";

  return (
    <div className="flex flex-col gap-8">
      <QuotaBanner isVisible={isQuotaExhaustedIn([live, upcoming])} />
      <MatchSection
        title="Sedang live"
        query={live}
        now={now}
        showLocked={showLocked}
        emptyTitle="Tidak ada laga live saat ini"
        emptyDetail={nextText}
      />
      {/* Menunggu daftar live, agar bagian ini tidak terdorong turun saat laga live muncul. */}
      {!live.isPending && (
        <>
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
        </>
      )}
    </div>
  );
}
