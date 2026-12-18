// Placeholder sampai Fase 2 (task.md T2.8). Hanya menampilkan bahwa fondasi berjalan.

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">BOLARAb</h1>
      <p className="text-muted">
        Fondasi aktif. Halaman beranda dibangun di Fase 2. Cek data lewat{" "}
        <a className="text-accent underline" href="/api/matches?status=live">
          /api/matches?status=live
        </a>
        .
      </p>
    </main>
  );
}
