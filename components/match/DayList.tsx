"use client";

import { useState } from "react";

import { isQuotaExhaustedIn } from "@/lib/api-client";
import type { MatchListStatus } from "@/lib/types";
import { useMatches } from "@/hooks/useMatches";
import { useNow } from "@/hooks/useNow";
import { MatchSection } from "@/components/match/MatchSection";
import { QuotaBanner } from "@/components/states/QuotaBanner";
import { Toggle } from "@/components/ui/Toggle";

type DayListProps = {
  status: Exclude<MatchListStatus, "live">;
  title: string;
  emptyTitle: string;
};

/** Daftar satu hari (hari ini). Pemilih tanggal menyusul di Fase 4 (task.md T4.1). */
export function DayList({ status, title, emptyTitle }: DayListProps) {
  const [showLocked, setShowLocked] = useState(false);
  const now = useNow(30_000);
  const query = useMatches(status);

  return (
    <div className="flex flex-col gap-4">
      <QuotaBanner isVisible={isQuotaExhaustedIn([query])} />
      <MatchSection
        title={title}
        query={query}
        now={now}
        showLocked={showLocked}
        emptyTitle={emptyTitle}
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
