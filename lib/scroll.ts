/**
 * Gulir kontainer horizontal agar `item` berada di tengah, tanpa menyentuh halaman.
 * scrollIntoView() ikut menggulir semua leluhur, termasuk viewport halaman di HP, sehingga
 * seluruh halaman bisa bergeser ke samping.
 */
export function centerInScroller(item: HTMLElement | null) {
  const scroller = item?.closest<HTMLElement>("[data-scroller]");
  if (!item || !scroller) return;
  const left = item.offsetLeft - (scroller.clientWidth - item.offsetWidth) / 2;
  scroller.scrollTo({ left: Math.max(0, left), behavior: "instant" });
}
