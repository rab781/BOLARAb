import { describe, expect, it } from "vitest";

import { dayListCopy, resolveSelectedDate, stripDays } from "@/lib/date-strip";

const TODAY = "2026-12-19"; // Sabtu

describe("stripDays", () => {
  it("jadwal: hari ini sampai 5 hari ke depan", () => {
    const days = stripDays("upcoming", TODAY);
    expect(days.map((d) => d.date)).toEqual([
      "2026-12-19",
      "2026-12-20",
      "2026-12-21",
      "2026-12-22",
      "2026-12-23",
      "2026-12-24",
    ]);
    expect(days.map((d) => d.label)).toEqual(["Hari ini", "Besok", "Sen", "Sel", "Rab", "Kam"]);
    expect(days[2]).toMatchObject({ day: "21", fullLabel: "Senin, 21 Desember" });
  });

  it("hasil: 7 hari ke belakang sampai hari ini, urut lama ke baru", () => {
    const days = stripDays("finished", TODAY);
    expect(days).toHaveLength(8);
    expect(days[0]!.date).toBe("2026-12-12");
    expect(days.at(-2)!.label).toBe("Kemarin");
    expect(days.at(-1)!.label).toBe("Hari ini");
  });

  it("melewati pergantian bulan dan tahun", () => {
    const days = stripDays("upcoming", "2026-12-29");
    expect(days.at(-1)).toMatchObject({ date: "2027-01-03", day: "3" });
  });
});

describe("resolveSelectedDate", () => {
  it("memakai tanggal dari URL bila ada di strip", () => {
    expect(resolveSelectedDate("upcoming", "2026-12-21", TODAY)).toBe("2026-12-21");
    expect(resolveSelectedDate("finished", "2026-12-12", TODAY)).toBe("2026-12-12");
  });

  it("kembali ke hari ini untuk tanggal kosong, rusak, atau di luar rentang", () => {
    expect(resolveSelectedDate("upcoming", null, TODAY)).toBe(TODAY);
    expect(resolveSelectedDate("upcoming", "besok", TODAY)).toBe(TODAY);
    expect(resolveSelectedDate("upcoming", "2026-02-30", TODAY)).toBe(TODAY);
    expect(resolveSelectedDate("upcoming", "2026-12-18", TODAY)).toBe(TODAY); // kemarin
    expect(resolveSelectedDate("finished", "2026-12-20", TODAY)).toBe(TODAY); // besok
  });
});

describe("dayListCopy", () => {
  it("judul relatif untuk hari ini, besok, dan kemarin", () => {
    expect(dayListCopy("upcoming", TODAY, TODAY).title).toBe("Jadwal hari ini");
    expect(dayListCopy("upcoming", "2026-12-20", TODAY).title).toBe("Jadwal besok");
    expect(dayListCopy("finished", "2026-12-18", TODAY)).toEqual({
      title: "Hasil kemarin",
      emptyTitle: "Tidak ada hasil laga kemarin",
    });
  });

  it("judul tanggal lengkap untuk hari lain", () => {
    expect(dayListCopy("upcoming", "2026-12-22", TODAY)).toEqual({
      title: "Jadwal Selasa, 22 Desember",
      emptyTitle: "Tidak ada laga pada Selasa, 22 Desember",
    });
  });

  it("teks kosong hari ini tetap seperti sebelumnya", () => {
    expect(dayListCopy("upcoming", TODAY, TODAY).emptyTitle).toBe("Tidak ada laga lagi hari ini");
    expect(dayListCopy("finished", TODAY, TODAY).emptyTitle).toBe(
      "Belum ada laga yang selesai hari ini",
    );
  });
});
