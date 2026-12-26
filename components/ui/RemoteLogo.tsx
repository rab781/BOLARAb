"use client";

import { useState } from "react";
import Image from "next/image";

import { cn } from "@/lib/cn";

type RemoteLogoProps = {
  /** URL yang sudah lolos allowlist IMAGE_HOSTS di mapper. */
  src: string;
  /** Lebar tampilan dalam px; className menentukan ukuran di layar. */
  size: number;
  className?: string;
  loading?: "lazy" | "eager";
  /** Dipanggil bila logo sama sekali tidak bisa dimuat. */
  onError?: () => void;
};

/**
 * Logo tim atau kompetisi. CDN penyedia mengirim PNG ±100 KB, jadi diperkecil lewat next/image.
 * Bila pengecil gambar gagal (mis. kuota Vercel habis), logo asli dimuat langsung dari CDN.
 */
export function RemoteLogo({ src, size, className, loading = "lazy", onError }: RemoteLogoProps) {
  const [isDirect, setIsDirect] = useState(false);
  return (
    <Image
      key={String(isDirect)}
      src={src}
      alt=""
      width={size}
      height={size}
      loading={loading}
      unoptimized={isDirect}
      onError={() => (isDirect ? onError?.() : setIsDirect(true))}
      className={cn("shrink-0 object-contain", className)}
    />
  );
}
