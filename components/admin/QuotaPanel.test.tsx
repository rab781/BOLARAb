// @vitest-environment jsdom
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { QuotaPanel } from "@/components/admin/QuotaPanel";
import { server } from "@/tests/msw/server";
import { renderWithQuery } from "@/tests/render";

const meta = { cachedAt: "2026-12-09T05:00:00Z", stale: false, quotaLow: false };

describe("QuotaPanel", () => {
  it("mengirim token sebagai Bearer dan menampilkan sisa kuota", async () => {
    let auth: string | null = null;
    server.use(
      http.get("*/api/quota", ({ request }) => {
        auth = request.headers.get("authorization");
        return HttpResponse.json({
          data: {
            plan: "FREE",
            limitDaily: 1000,
            usageToday: 150,
            remaining: 850,
            resetIn: "2 Hours",
          },
          meta,
        });
      }),
    );
    renderWithQuery(<QuotaPanel />);

    await userEvent.type(screen.getByLabelText("Token admin"), "rahasia-admin");
    await userEvent.click(screen.getByRole("button", { name: "Lihat kuota" }));

    expect(await screen.findByText("850")).toBeInTheDocument();
    expect(screen.getByText("150")).toBeInTheDocument();
    expect(screen.getByText("07:00 WIB (2 Hours lagi)")).toBeInTheDocument();
    expect(auth).toBe("Bearer rahasia-admin");
  });

  it("token salah → pesan error dari server", async () => {
    server.use(
      http.get("*/api/quota", () =>
        HttpResponse.json(
          { error: { code: "UNAUTHORIZED", message: "Token admin tidak valid" } },
          { status: 401 },
        ),
      ),
    );
    renderWithQuery(<QuotaPanel />);
    await userEvent.type(screen.getByLabelText("Token admin"), "salah");
    await userEvent.click(screen.getByRole("button", { name: "Lihat kuota" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Token admin tidak valid");
  });
});
