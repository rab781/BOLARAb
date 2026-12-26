import { cn } from "@/lib/cn";

const SHAPE_CLASS = {
  control: "rounded-control",
  card: "rounded-card",
  circle: "rounded-full",
} as const;

type SkeletonProps = {
  shape?: keyof typeof SHAPE_CLASS;
  /** Ukuran dan posisi; sudut diatur lewat shape. */
  className?: string;
};

/** Blok abu-abu saat memuat. Dekoratif: pembaca layar memakai teks status di induknya. */
export function Skeleton({ shape = "control", className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn("bg-line motion-safe:animate-pulse", SHAPE_CLASS[shape], className)}
    />
  );
}
