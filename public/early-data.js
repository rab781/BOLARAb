// Meminta data laga bersamaan dengan HTML, tanpa menunggu aplikasi selesai dimuat. Hasilnya diambil
// sekali oleh fetchApi (lib/api-client.ts). Bukan rel=preload: WebKit tidak memakainya ulang untuk
// fetch(), sehingga data diminta dua kali. Alamat harus sama dengan lib/api-paths.ts
// (dijaga lib/early-data.test.ts).
(() => {
  const { pathname, search } = window.location;
  const match = /^\/match\/([^/]+)$/.exec(pathname);
  // Dengan ?tanggal, daftar yang diminta bergantung pada hari ini di browser.
  const hasDate = new URLSearchParams(search).has("tanggal");

  let paths = [];
  if (pathname === "/") paths = ["/api/matches?status=live", "/api/matches?status=upcoming"];
  else if (pathname === "/jadwal" && !hasDate) paths = ["/api/matches?status=upcoming"];
  else if (pathname === "/hasil" && !hasDate) paths = ["/api/matches?status=finished"];
  else if (match) paths = [`/api/match/${match[1]}`];

  const responses = {};
  for (const path of paths) {
    const response = fetch(path, { headers: { Accept: "application/json" } });
    // Gagal di sini tidak apa-apa: fetchApi meminta ulang.
    response.catch(() => {});
    responses[path] = { response, startedAt: Date.now() };
  }
  window.__bolarabEarlyData = responses;
})();
