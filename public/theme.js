// Memasang tema tersimpan sebelum halaman digambar, agar tidak berkedip gelap lalu terang.
// Dimuat tanpa async di <head> (app/layout.tsx). Kunci dan nilainya sama dengan lib/theme.ts.
try {
  if (localStorage.getItem("bolarab:tema") === "light") {
    document.documentElement.dataset.theme = "light";
  }
} catch {
  // Penyimpanan diblokir: tetap gelap.
}
