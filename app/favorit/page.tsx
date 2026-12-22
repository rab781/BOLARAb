import type { Metadata } from "next";

import { FavoritesView } from "@/components/match/FavoritesView";

export const metadata: Metadata = { title: "Favorit" };

export default function FavoritesPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="sr-only">Favorit</h1>
      <FavoritesView />
    </div>
  );
}
