type LiveBadgeProps = {
  /** Menit atau keterangan dari API, mis. "67'" atau "HT". */
  text: string | null;
};

export function LiveBadge({ text }: LiveBadgeProps) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-live">
      <span aria-hidden="true" className="relative flex size-2">
        <span className="absolute inline-flex size-full rounded-full bg-live opacity-75 motion-safe:animate-ping" />
        <span className="relative inline-flex size-2 rounded-full bg-live" />
      </span>
      <span>Live</span>
      {text && <span className="font-score text-base tabular-nums">{text}</span>}
    </span>
  );
}
