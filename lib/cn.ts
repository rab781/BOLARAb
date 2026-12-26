import { type ClassValue, clsx } from "clsx";

/**
 * Gabung kelas Tailwind kondisional. Tidak menyelesaikan konflik: jangan kirim dua kelas untuk
 * properti yang sama, sediakan prop. (tailwind-merge menambah ±100 ms saat memuat di HP lambat.)
 */
export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}
