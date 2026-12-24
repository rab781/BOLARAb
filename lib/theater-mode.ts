// Mode teater di halaman tonton (task.md T4.7). Diingat agar tetap aktif saat pindah laga
// dari panel "Laga live lain".

export const THEATER_KEY = "bolarab:teater";

/** false juga saat di server atau localStorage diblokir browser. */
export function readTheaterMode(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(THEATER_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveTheaterMode(isTheater: boolean) {
  try {
    if (isTheater) window.localStorage.setItem(THEATER_KEY, "1");
    else window.localStorage.removeItem(THEATER_KEY);
  } catch {
    // Penyimpanan diblokir atau penuh: pilihan tetap berlaku di halaman ini.
  }
}
