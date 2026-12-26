/**
 * Urut nama tanpa membedakan huruf besar dan aksen ("Süper Lig" di antara S). Bukan localeCompare:
 * pemakaian pertamanya memuat data bahasa browser, ±100 ms di HP lambat.
 */
export function compareNames(a: string, b: string): number {
  const [keyA, keyB] = [sortKey(a), sortKey(b)];
  return keyA < keyB ? -1 : keyA > keyB ? 1 : 0;
}

function sortKey(name: string): string {
  return name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}
