import type { MatchDetail } from "@/lib/types";

type MatchInfoProps = {
  match: Pick<MatchDetail, "venue" | "referee" | "managers" | "home" | "away">;
};

/** Info laga; baris tanpa data tidak ditampilkan (task.md T2.18). */
export function MatchInfo({ match }: MatchInfoProps) {
  const venue = [match.venue?.stadium, match.venue?.city].filter(Boolean).join(", ");
  const rows = [
    { label: "Stadion", value: venue },
    { label: "Wasit", value: match.referee },
    { label: `Pelatih ${match.home.name}`, value: match.managers.home },
    { label: `Pelatih ${match.away.name}`, value: match.managers.away },
  ].filter((row): row is { label: string; value: string } => Boolean(row.value));

  if (rows.length === 0) return null;

  return (
    <section
      aria-labelledby="match-info"
      className="rounded-card border border-line bg-surface p-4"
    >
      <h2 id="match-info" className="mb-3 font-semibold">
        Info laga
      </h2>
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
        {rows.map((row) => (
          <div key={row.label} className="contents">
            <dt className="text-muted">{row.label}</dt>
            <dd className="mb-2 sm:mb-0">{row.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
