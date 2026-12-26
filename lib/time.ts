// Semua waktu disimpan & diolah dalam UTC, ditampilkan di zona pengguna (default WIB).
// Dipakai di browser: pakai Intl bawaan, bukan date-fns (lihat lib/time-range.ts untuk server).

export const DEFAULT_TIME_ZONE = "Asia/Jakarta";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// Membuat Intl.DateTimeFormat mahal di HP lambat, jadi satu per zona lalu dipakai ulang.
function cachedFormat(locale: string, options: Intl.DateTimeFormatOptions) {
  const formats = new Map<string, Intl.DateTimeFormat>();
  return (date: Date, timeZone: string): string => {
    let format = formats.get(timeZone);
    if (!format) {
      format = new Intl.DateTimeFormat(locale, { ...options, timeZone });
      formats.set(timeZone, format);
    }
    return format.format(date);
  };
}

// Bahasa Swedia menulis tanggal sebagai YYYY-MM-DD.
const formatIsoDate = cachedFormat("sv-SE", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const formatClock = cachedFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Tanggal hari ini (YYYY-MM-DD) di zona tertentu. */
export function todayIn(timeZone: string = DEFAULT_TIME_ZONE, now: Date = new Date()): string {
  return formatIsoDate(now, timeZone);
}

export function isValidDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** "21:00" */
export function formatKickoff(iso: string, timeZone: string = DEFAULT_TIME_ZONE): string {
  return formatClock(new Date(iso), timeZone);
}

/** "1j 05m" / "12m" sampai kick-off; null jika sudah lewat. */
export function countdown(iso: string, now: number = Date.now()): string | null {
  const totalMinutes = Math.ceil((Date.parse(iso) - now) / 60_000);
  if (totalMinutes <= 0) return null;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  return `${hours}j ${String(minutes).padStart(2, "0")}m`;
}
