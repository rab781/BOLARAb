// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { defaultSourceId, nextSourceId, SourcePicker } from "@/components/player/SourcePicker";
import { makeSource } from "@/tests/factories/match";

const sources = [
  makeSource({ id: "s1", label: "Stream 1", hd: false, language: null }),
  makeSource({ id: "s2", label: "Stream 2", hd: true, language: "English" }),
  makeSource({ id: "s3", label: "Stream 3", hd: false, language: "Spanish" }),
];

describe("SourcePicker", () => {
  it("menandai sumber terpilih dan menampilkan HD & bahasa", () => {
    render(<SourcePicker sources={sources} selectedId="s2" onSelect={() => {}} />);
    const selected = screen.getByRole("button", { name: /stream 2/i });
    expect(selected).toHaveAttribute("aria-pressed", "true");
    expect(selected).toHaveTextContent("HD");
    expect(selected).toHaveTextContent("English");
    expect(screen.getByRole("button", { name: /stream 1/i })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("memanggil onSelect saat sumber lain dipilih", async () => {
    const onSelect = vi.fn();
    render(<SourcePicker sources={sources} selectedId="s2" onSelect={onSelect} />);
    await userEvent.click(screen.getByRole("button", { name: /stream 3/i }));
    expect(onSelect).toHaveBeenCalledWith("s3");
  });
});

describe("defaultSourceId & nextSourceId", () => {
  it("default = HD pertama, atau sumber pertama jika tidak ada HD", () => {
    expect(defaultSourceId(sources)).toBe("s2");
    expect(defaultSourceId([sources[0]!, sources[2]!])).toBe("s1");
    expect(defaultSourceId([])).toBeNull();
  });

  it("sumber berikutnya berputar ke awal; null jika hanya satu", () => {
    expect(nextSourceId(sources, "s2")).toBe("s3");
    expect(nextSourceId(sources, "s3")).toBe("s1");
    expect(nextSourceId([sources[0]!], "s1")).toBeNull();
  });
});
