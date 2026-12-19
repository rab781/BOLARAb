// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ApiError, isQuotaExhaustedIn } from "@/lib/api-client";
import { QuotaBanner } from "@/components/states/QuotaBanner";

describe("QuotaBanner", () => {
  it("tampil hanya saat kuota habis", () => {
    const { rerender } = render(<QuotaBanner isVisible={false} />);
    expect(screen.queryByText(/kuota data hari ini habis/i)).not.toBeInTheDocument();
    rerender(<QuotaBanner isVisible />);
    expect(screen.getByText("Kuota data hari ini habis, data mungkin tertunda.")).toBeVisible();
  });
});

describe("isQuotaExhaustedIn", () => {
  const meta = { cachedAt: "x", stale: true, quotaLow: true };

  it("true dari meta.quotaExhausted atau error QUOTA_EXHAUSTED", () => {
    expect(isQuotaExhaustedIn([{ data: { meta: { ...meta, quotaExhausted: true } } }])).toBe(true);
    expect(isQuotaExhaustedIn([{ error: new ApiError("QUOTA_EXHAUSTED", 503, "habis") }])).toBe(
      true,
    );
    expect(isQuotaExhaustedIn([{ data: { meta } }, { error: new Error("lain") }])).toBe(false);
  });
});
