// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { EmptyState } from "@/components/states/EmptyState";
import { ErrorState } from "@/components/states/ErrorState";

describe("EmptyState", () => {
  it("menampilkan judul dan keterangan", () => {
    render(<EmptyState title="Tidak ada laga live saat ini">Berikutnya: A vs B</EmptyState>);
    expect(screen.getByText("Tidak ada laga live saat ini")).toBeInTheDocument();
    expect(screen.getByText("Berikutnya: A vs B")).toBeInTheDocument();
  });
});

describe("ErrorState", () => {
  it("menampilkan pesan sebagai alert dan tombol coba lagi", async () => {
    const onRetry = vi.fn();
    render(<ErrorState message="Penyedia data sedang bermasalah" onRetry={onRetry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Penyedia data sedang bermasalah");
    await userEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("menonaktifkan tombol saat memuat ulang", () => {
    render(<ErrorState message="x" onRetry={() => {}} isRetrying />);
    expect(screen.getByRole("button", { name: "Memuat ulang…" })).toBeDisabled();
  });
});
