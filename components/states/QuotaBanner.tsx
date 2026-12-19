type QuotaBannerProps = {
  isVisible: boolean;
};

/** task.md T3.5: kuota SportSRC habis → data yang tampil adalah cache terakhir. */
export function QuotaBanner({ isVisible }: QuotaBannerProps) {
  if (!isVisible) return null;
  return (
    <div role="status" className="rounded-card border border-line bg-surface px-4 py-3 text-sm">
      <p className="font-medium">Kuota data hari ini habis, data mungkin tertunda.</p>
      <p className="text-muted">Skor dan jadwal diperbarui lagi setelah pukul 07:00 WIB.</p>
    </div>
  );
}
