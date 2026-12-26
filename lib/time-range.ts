import { addDays } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

import { DEFAULT_TIME_ZONE, isValidDate } from "@/lib/time";

// Hitungan rentang tanggal untuk /api/*. Terpisah dari lib/time.ts agar date-fns tidak ikut ke
// bundle browser.

export const DATE_RANGE_DAYS = 7;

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
