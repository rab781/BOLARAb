import { describe, expect, it } from "vitest";

import { compareNames } from "@/lib/compare-names";

describe("compareNames", () => {
  it("mengabaikan huruf besar dan aksen", () => {
    const names = ["Süper Lig", "serie B", "Swiss League", "Éire Cup", "Bundesliga"];
    expect(names.sort(compareNames)).toEqual([
      "Bundesliga",
      "Éire Cup",
      "serie B",
      "Süper Lig",
      "Swiss League",
    ]);
    expect(compareNames("Copa", "copa")).toBe(0);
  });
});
