import { addDays } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

// Semua waktu disimpan & diolah dalam UTC, ditampilkan di zona pengguna (default WIB).

export const DEFAULT_TIME_ZONE = "Asia/Jakarta";
export const DATE_RANGE_DAYS = 7;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Tanggal hari ini (YYYY-MM-DD) di zona tertentu. */
export function todayIn(timeZone: string = DEFAULT_TIME_ZONE, now: Date = new Date()): string {
  return formatInTimeZone(now, timeZone, "yyyy-MM-dd");
}

export function isValidDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** Tanggal berada di rentang hari ini ± DATE_RANGE_DAYS (zona WIB)? */
export function isDateInRange(
  value: string,
  timeZone: string = DEFAULT_TIME_ZONE,
  now: Date = new Date(),
): boolean {
  if (!isValidDate(value)) return false;
  const min = formatInTimeZone(addDays(now, -DATE_RANGE_DAYS), timeZone, "yyyy-MM-dd");
  const max = formatInTimeZone(addDays(now, DATE_RANGE_DAYS), timeZone, "yyyy-MM-dd");
  return value >= min && value <= max;
}

/**
 * Batas satu hari lokal dalam UTC, dan tanggal UTC yang beririsan dengannya.
 * SportSRC memakai tanggal UTC, sehingga satu hari WIB (UTC+7) = sebagian tanggal UTC
 * kemarin (17:00–24:00) + sebagian tanggal UTC hari itu (00:00–17:00).
 */
export function localDayInUtc(date: string, timeZone: string = DEFAULT_TIME_ZONE) {
  const start = fromZonedTime(`${date}T00:00:00`, timeZone);
  const end = fromZonedTime(
    `${formatInTimeZone(addDays(start, 1), timeZone, "yyyy-MM-dd")}T00:00:00`,
    timeZone,
  );
  const utcDates = new Set([
    formatInTimeZone(start, "UTC", "yyyy-MM-dd"),
    formatInTimeZone(new Date(end.getTime() - 1), "UTC", "yyyy-MM-dd"),
  ]);
  return { startIso: start.toISOString(), endIso: end.toISOString(), utcDates: [...utcDates] };
}

/** "21:00" */
export function formatKickoff(iso: string, timeZone: string = DEFAULT_TIME_ZONE): string {
  return formatInTimeZone(new Date(iso), timeZone, "HH:mm");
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
