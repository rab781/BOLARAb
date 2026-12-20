// Kerja yang tidak ditunggu respons (pembaruan cache di latar, simpan kuota).
//
// Di Vercel, fungsi dibekukan begitu respons terkirim: promise yang dibiarkan jalan sendiri
// tidak pernah selesai, sehingga cache basi tidak pernah diperbarui. server-init memasang
// after() dari next/server agar kerja ini tetap jalan sampai selesai setelah respons terkirim.

export type BackgroundTask = () => Promise<unknown>;
type Scheduler = (task: BackgroundTask) => void;

/** Bawaan (tes, skrip): jalankan langsung tanpa ditunggu. */
const detached: Scheduler = (task) => {
  void task();
};

let scheduler: Scheduler = detached;

export function configureBackground(next: Scheduler | null) {
  scheduler = next ?? detached;
}

/** Jadwalkan kerja di latar; error dicatat, tidak pernah dilempar ke pemanggil. */
export function runInBackground(label: string, task: BackgroundTask) {
  const safe = () =>
    task().catch((error: unknown) => {
      console.error(`[${label}] gagal di latar`, error);
    });
  try {
    scheduler(safe);
  } catch {
    // Di luar konteks request (after() melempar): tetap jalankan tanpa ditunggu.
    detached(safe);
  }
}
