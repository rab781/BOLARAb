// Dijalankan sekali saat server start: env yang salah langsung gagal dengan pesan jelas
// (deployment-workflow.md §2), bukan saat request pertama.

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { ensureServerInit } = await import("@/lib/server-init");
    ensureServerInit();
  }
}
