import { countdown } from "@/lib/time";
import type { MatchDetail } from "@/lib/types";
import { detailRefetchInterval } from "@/hooks/useMatchDetail";

type NoStreamProps = {
  match: MatchDetail;
  now: number;
  isChecking: boolean;
};

/** Pengganti player saat belum/tidak ada sumber (task.md T2.17). */
export function NoStream({ match, now, isChecking }: NoStreamProps) {
  const isFinished = match.status === "finished";
  const untilKickoff = isFinished ? null : countdown(match.kickoff, now);
  const isPolling = detailRefetchInterval(match, now) !== false;

  return (
    <div
      role="status"
      className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-card border border-line bg-surface px-6 text-center"
    >
      {isFinished && <p className="font-medium">Laga sudah selesai. Tidak ada siaran ulang.</p>}

      {untilKickoff && (
        <>
          <p className="text-sm text-muted">Kick-off dalam</p>
          <p className="font-score text-5xl font-bold tabular-nums">{untilKickoff}</p>
          <p className="max-w-sm text-sm text-muted">Stream biasanya muncul menjelang kick-off.</p>
        </>
      )}

      {!isFinished && !untilKickoff && <p className="font-medium">Stream belum tersedia.</p>}

      {isPolling && (
        <p className="text-xs text-muted">
          {isChecking ? "Mengecek stream…" : "Halaman ini mengecek stream baru tiap 2 menit."}
        </p>
      )}
    </div>
  );
}
