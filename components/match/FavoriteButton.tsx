import { cn } from "@/lib/cn";

type FavoriteButtonProps = {
  /** Nama tim atau kompetisi, untuk pembaca layar. */
  name: string;
  isFavorite: boolean;
  onToggle: () => void;
  className?: string;
};

export function FavoriteButton({ name, isFavorite, onToggle, className }: FavoriteButtonProps) {
  return (
    <button
      type="button"
      aria-label={`Favoritkan ${name}`}
      aria-pressed={isFavorite}
      onClick={onToggle}
      className={cn(
        "inline-flex size-11 shrink-0 items-center justify-center rounded-control transition-colors",
        isFavorite ? "text-accent" : "text-muted hover:text-fg",
        className,
      )}
    >
      <StarIcon isFilled={isFavorite} className="size-5" />
    </button>
  );
}

export function StarIcon({ isFilled, className }: { isFilled: boolean; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill={isFilled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z" />
    </svg>
  );
}
