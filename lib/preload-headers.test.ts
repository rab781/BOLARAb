import { describe, expect, it } from "vitest";

import { matchDetailPath, matchesPath } from "@/lib/api-paths";
import { DATE_PARAM } from "@/lib/league-filter";
import { buildPreloadHeaders } from "@/lib/preload-headers";

const rules = Object.fromEntries(buildPreloadHeaders().map((rule) => [rule.source, rule]));
const link = (source: string) => rules[source]!.headers[0]!.value;

describe("buildPreloadHeaders", () => {
  it("memakai alamat yang sama dengan hooks", () => {
    expect(link("/")).toContain(`<${matchesPath("live")}>; rel=preload; as=fetch; crossorigin`);
    expect(link("/")).toContain(`<${matchesPath("upcoming")}>`);
    expect(link("/hasil")).toContain(`<${matchesPath("finished")}>`);
    expect(link("/match/:id").replace(":id", "abc-1")).toContain(`<${matchDetailPath("abc-1")}>`);
  });

  it("Jadwal dan Hasil dengan ?tanggal tidak di-preload", () => {
    for (const source of ["/jadwal", "/hasil"]) {
      expect(rules[source]!.missing).toEqual([{ type: "query", key: DATE_PARAM }]);
    }
  });
});
