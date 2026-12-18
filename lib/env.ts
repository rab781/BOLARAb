import "server-only";

import { z } from "zod";

// security-policies.md §1 & deployment-workflow.md §2: satu pintu untuk semua env server.

const hostList = z
  .string()
  .optional()
  .transform((value) =>
    (value ?? "")
      .split(",")
      .map((host) => host.trim().toLowerCase())
      .filter(Boolean),
  );

const emptyToUndefined = (value: unknown) => (value === "" ? undefined : value);

const envSchema = z
  .object({
    SPORTSRC_MODE: z.enum(["live", "fixtures"]).default("fixtures"),
    SPORTSRC_API_KEY: z.preprocess(emptyToUndefined, z.string().min(8).optional()),
    CACHE_DRIVER: z.enum(["memory", "redis"]).default("memory"),
    CACHE_PREFIX: z.string().default("dev:"),
    UPSTASH_REDIS_REST_URL: z.preprocess(emptyToUndefined, z.url().optional()),
    UPSTASH_REDIS_REST_TOKEN: z.preprocess(emptyToUndefined, z.string().optional()),
    ADMIN_TOKEN: z.preprocess(emptyToUndefined, z.string().min(32).optional()),
    EMBED_HOSTS: hostList,
    IMAGE_HOSTS: hostList,
  })
  .superRefine((env, ctx) => {
    if (env.SPORTSRC_MODE === "live" && !env.SPORTSRC_API_KEY) {
      ctx.addIssue({
        code: "custom",
        path: ["SPORTSRC_API_KEY"],
        message: "wajib diisi jika SPORTSRC_MODE=live",
      });
    }
    if (
      env.CACHE_DRIVER === "redis" &&
      !(env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["UPSTASH_REDIS_REST_URL"],
        message:
          "UPSTASH_REDIS_REST_URL dan UPSTASH_REDIS_REST_TOKEN wajib jika CACHE_DRIVER=redis",
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

let cachedEnv: Env | undefined;

export function getEnv(): Env {
  if (cachedEnv) return cachedEnv;

  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Environment variable tidak valid:\n${issues}`);
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

/** Hanya untuk tes: paksa env dibaca ulang dari process.env. */
export function resetEnvForTests() {
  cachedEnv = undefined;
}
