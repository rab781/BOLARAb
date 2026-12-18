import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/** Gabung kelas Tailwind kondisional tanpa konflik. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
