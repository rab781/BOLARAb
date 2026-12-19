type ErrorStateProps = {
  message: string;
  onRetry?: () => void;
  isRetrying?: boolean;
};

export function ErrorState({ message, onRetry, isRetrying = false }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="rounded-card border border-live/40 bg-live/10 px-4 py-6 text-center"
    >
      <p>{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          disabled={isRetrying}
          className="mt-3 min-h-11 rounded-control border border-line bg-surface px-4 font-medium hover:bg-line disabled:opacity-60"
        >
          {isRetrying ? "Memuat ulang…" : "Coba lagi"}
        </button>
      )}
    </div>
  );
}
