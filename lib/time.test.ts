import { describe, expect, it } from "vitest";

import { countdown, formatKickoff, isValidDate, todayIn } from "./time";
import { isDateInRange, localDayInUtc } from "./time-range";

describe("time", () => {
  it("memformat jam kick-off dalam WIB", () => {
    expect(formatKickoff("2026-12-09T14:00:00.000Z")).toBe("21:00");
    // Tengah malam ditulis 00, bukan 24.
    expect(formatKickoff("2026-12-09T17:05:00.000Z")).toBe("00:05");
  });

  it("tanggal hari ini mengikuti WIB, bukan UTC", () => {
    // 18:00 UTC = 01:00 WIB keesokan harinya
    expect(todayIn("Asia/Jakarta", new Date("2026-12-09T18:00:00Z"))).toBe("2026-12-10");
    expect(todayIn("UTC", new Date("2026-12-09T18:00:00Z"))).toBe("2026-12-09");
  });

  it("memvalidasi format dan keberadaan tanggal", () => {
    expect(isValidDate("2026-12-09")).toBe(true);
    expect(isValidDate("2026-02-30")).toBe(false);
    expect(isValidDate("09-12-2026")).toBe(false);
  });

  it("membatasi tanggal ke rentang ±7 hari", () => {
    const now = new Date("2026-12-09T05:00:00Z");
    expect(isDateInRange("2026-12-02", "Asia/Jakarta", now)).toBe(true);
    expect(isDateInRange("2026-12-16", "Asia/Jakarta", now)).toBe(true);
    expect(isDateInRange("2026-12-01", "Asia/Jakarta", now)).toBe(false);
    expect(isDateInRange("2026-12-17", "Asia/Jakarta", now)).toBe(false);
  });

  it("satu hari WIB = 17:00 UTC kemarin s.d. 17:00 UTC hari itu (dua tanggal UTC)", () => {
    expect(localDayInUtc("2026-12-10")).toEqual({
      startIso: "2026-12-09T17:00:00.000Z",
      endIso: "2026-12-10T17:00:00.000Z",
      utcDates: ["2026-12-09", "2026-12-10"],
    });
  });

  it("satu hari UTC hanya butuh satu tanggal UTC", () => {
    expect(localDayInUtc("2026-12-10", "UTC").utcDates).toEqual(["2026-12-10"]);
  });

  it("menghitung mundur ke kick-off", () => {
    const now = Date.parse("2026-12-09T12:00:00Z");
    expect(countdown("2026-12-09T12:12:00Z", now)).toBe("12m");
    expect(countdown("2026-12-09T13:05:00Z", now)).toBe("1j 05m");
    expect(countdown("2026-12-09T11:00:00Z", now)).toBeNull();
  });
});
