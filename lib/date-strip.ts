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
  /** "Desember", untuk pembaca layar. */
  month: string;
};

// Nama ditulis di sini, bukan lewat date-fns/locale, agar tidak menambah bundle browser.
const WEEKDAYS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function shift(date: string, days: number): string {
  const shifted = new Date(`${date}T00:00:00Z`);
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, 10);
}

/** Hitungan dalam UTC: tanggal tidak bergeser oleh zona waktu perangkat. */
function dateParts(date: string) {
  const value = new Date(`${date}T00:00:00Z`);
  return {
    weekday: WEEKDAYS[value.getUTCDay()]!,
    day: String(value.getUTCDate()),
    month: MONTHS[value.getUTCMonth()]!,
  };
}

/** "Senin, 21 Desember" */
function fullDate(date: string): string {
  const { weekday, day, month } = dateParts(date);
  return `${weekday}, ${day} ${month}`;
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
    const { weekday, day, month } = dateParts(date);
    return {
      date,
      label: relative ? relative[0]!.toUpperCase() + relative.slice(1) : weekday.slice(0, 3),
      day,
      month,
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
  const when = relative ?? fullDate(date);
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
