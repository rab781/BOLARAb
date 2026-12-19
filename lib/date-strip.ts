import { addDays } from "date-fns";
import { id as localeId } from "date-fns/locale/id";
import { formatInTimeZone } from "date-fns-tz";

import { isValidDate } from "@/lib/time";

// Strip tanggal Jadwal & Hasil (design.md §6.5, task.md T4.1–T4.3).
// Semua tanggal berupa hari WIB "YYYY-MM-DD"; "today" berasal dari todayIn().

export type DayListKind = "upcoming" | "finished";

/** Jadwal: hari ini s.d. +5. Hasil: −7 s.d. hari ini (API menerima ±7 hari). */
const RANGE: Record<DayListKind, { from: number; to: number }> = {
  upcoming: { from: 0, to: 5 },
  finished: { from: -7, to: 0 },
};

export type StripDay = {
  date: string;
  /** "Hari ini", "Besok", "Kemarin", atau hari singkat ("Sen"). */
  label: string;
  /** Angka tanggal ("21"). */
  day: string;
  /** "Senin, 21 Desember" untuk pembaca layar. */
  fullLabel: string;
};

/** Tengah hari UTC: format per tanggal tidak bergeser oleh zona waktu. */
function noonUtc(date: string): Date {
  return new Date(`${date}T12:00:00Z`);
}

function shift(date: string, days: number): string {
  return formatInTimeZone(addDays(noonUtc(date), days), "UTC", "yyyy-MM-dd");
}

function format(date: string, pattern: string): string {
  return formatInTimeZone(noonUtc(date), "UTC", pattern, { locale: localeId });
}

function relativeName(date: string, today: string): "hari ini" | "besok" | "kemarin" | null {
  if (date === today) return "hari ini";
  if (date === shift(today, 1)) return "besok";
  if (date === shift(today, -1)) return "kemarin";
  return null;
}

export function stripDays(kind: DayListKind, today: string): StripDay[] {
  const { from, to } = RANGE[kind];
  return Array.from({ length: to - from + 1 }, (_, index) => {
    const date = shift(today, from + index);
    const relative = relativeName(date, today);
    return {
      date,
      label: relative ? relative[0]!.toUpperCase() + relative.slice(1) : format(date, "EEE"),
      day: format(date, "d"),
      fullLabel: format(date, "EEEE, d MMMM"),
    };
  });
}

/** Tanggal dari URL bila sah dan masih di rentang strip; selain itu hari ini. */
export function resolveSelectedDate(
  kind: DayListKind,
  param: string | null,
  today: string,
): string {
  if (!param || !isValidDate(param)) return today;
  return stripDays(kind, today).some((day) => day.date === param) ? param : today;
}

/** Judul & teks kosong untuk tanggal terpilih. */
export function dayListCopy(kind: DayListKind, date: string, today: string) {
  const relative = relativeName(date, today);
  const when = relative ?? format(date, "EEEE, d MMMM");
  const on = relative ?? `pada ${when}`;

  if (kind === "upcoming") {
    return {
      title: `Jadwal ${when}`,
      emptyTitle: date === today ? "Tidak ada laga lagi hari ini" : `Tidak ada laga ${on}`,
    };
  }
  return {
    title: `Hasil ${when}`,
    emptyTitle:
      date === today ? "Belum ada laga yang selesai hari ini" : `Tidak ada hasil laga ${on}`,
  };
}
