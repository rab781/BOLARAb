import { describe, expect, it, vi } from "vitest";

import { resetEnvForTests } from "@/lib/env";
import { getRemaining } from "@/lib/quota";
import account from "@/fixtures/account.json";

import { GET } from "./route";

const TOKEN = "t".repeat(40);

const get = (authorization?: string) =>
  GET(
    new Request("http://localhost/api/quota", {
      headers: authorization ? { authorization } : {},
    }),
  );

describe("GET /api/quota", () => {
  it("menolak tanpa token", async () => {
    vi.stubEnv("ADMIN_TOKEN", TOKEN);
    resetEnvForTests();
    expect((await get()).status).toBe(401);
  });

  it("menolak token salah", async () => {
    vi.stubEnv("ADMIN_TOKEN", TOKEN);
    resetEnvForTests();
    expect((await get("Bearer salah")).status).toBe(401);
  });

  it("menolak semua jika ADMIN_TOKEN tidak diset", async () => {
    expect((await get(`Bearer ${TOKEN}`)).status).toBe(401);
  });

  it("mengembalikan info kuota dengan token benar dan tidak di-cache CDN", async () => {
    vi.stubEnv("ADMIN_TOKEN", TOKEN);
    resetEnvForTests();

    const res = await get(`Bearer ${TOKEN}`);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(body.data).toMatchObject({
      plan: "FREE",
      limitDaily: 1000,
      remaining: account.data.remaining,
    });
    expect(getRemaining()).toBe(account.data.remaining);
  });
});
