"use client";

import { useLayoutEffect, useRef, useState } from "react";

import type { StreamSource } from "@/lib/types";

type StreamPlayerProps = {
  source: StreamSource;
  /** Batas membuka embedUrl (ISO). Lewat batas → minta link baru, jangan pasang yang lama. */
  expiresAt: string | null;
  onExpired: () => void;
};

/** Ambil link baru jika sisa masa buka < 60 dtk (link berlaku ±5 menit, task.md T2.14). */
export const EXPIRY_MARGIN_MS = 60_000;

export function isSourceExpired(expiresAt: string | null, now: number = Date.now()): boolean {
  return expiresAt !== null && now > Date.parse(expiresAt) - EXPIRY_MARGIN_MS;
}

export function StreamPlayer({ source, expiresAt, onExpired }: StreamPlayerProps) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const requestedFor = useRef<string | null>(null);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const isLoading = loadedUrl !== source.embedUrl;

  // src dipasang lewat effect, bukan atribut JSX: dengan cacheComponents halaman lama hanya
  // disembunyikan (Activity), dan iframe tersembunyi tetap memutar suara. Cleanup mengosongkan
  // iframe saat halaman disembunyikan; setup memasang lagi saat halaman tampil kembali.
  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;

    if (isSourceExpired(expiresAt)) {
      // Satu permintaan per expiresAt, agar tidak berputar jika server mengembalikan link yang sama.
      if (requestedFor.current !== expiresAt) {
        requestedFor.current = expiresAt;
        onExpired();
        return;
      }
    }

    frame.src = source.embedUrl;
    return () => {
      frame.src = "about:blank";
    };
  }, [source.embedUrl, expiresAt, onExpired]);

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-card bg-black">
      {/*
        Tanpa `sandbox`: penyedia stream memblokir iframe yang di-sandbox.
        Tanpa referrerPolicy="no-referrer": penyedia memeriksa Referer (design.md §3.2).
      */}
      <iframe
        ref={frameRef}
        title={`Stream ${source.label}`}
        allow="fullscreen; autoplay; encrypted-media; picture-in-picture"
        allowFullScreen
        onLoad={(event) => {
          if (event.currentTarget.src === new URL(source.embedUrl).href) {
            setLoadedUrl(source.embedUrl);
          }
        }}
        className="absolute inset-0 size-full border-0"
      />
      {isLoading && (
        <div
          role="status"
          className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-muted"
        >
          Memuat {source.label}…
        </div>
      )}
    </div>
  );
}
