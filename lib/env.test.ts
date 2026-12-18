import { describe, expect, it, vi } from "vitest";

import { getEnv, resetEnvForTests } from "./env";

function withEnv(values: Record<string, string>) {
  for (const [key, value] of Object.entries(values)) vi.stubEnv(key, value);
  resetEnvForTests();
}

describe("getEnv()", () => {
  it("default aman untuk pengembangan: fixtures + memori", () => {
    const env = getEnv();
    expect(env.SPORTSRC_MODE).toBe("fixtures");
    expect(env.CACHE_DRIVER).toBe("memory");
  });

  it("mode live tanpa API key → gagal dengan pesan jelas", () => {
    withEnv({ SPORTSRC_MODE: "live", SPORTSRC_API_KEY: "" });
    expect(() => getEnv()).toThrow(/SPORTSRC_API_KEY: wajib diisi/);
  });

  it("redis tanpa kredensial → gagal", () => {
    withEnv({ CACHE_DRIVER: "redis" });
    expect(() => getEnv()).toThrow(/UPSTASH_REDIS_REST_URL/);
  });

  it("ADMIN_TOKEN terlalu pendek → gagal", () => {
    withEnv({ ADMIN_TOKEN: "pendek" });
    expect(() => getEnv()).toThrow(/ADMIN_TOKEN/);
  });

  it("memecah daftar host dan menormalkan huruf kecil", () => {
    withEnv({ EMBED_HOSTS: " Embed.Test , cdn.test ,," });
    expect(getEnv().EMBED_HOSTS).toEqual(["embed.test", "cdn.test"]);
  });
});
