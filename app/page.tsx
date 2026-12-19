import { HomeView } from "@/components/match/HomeView";

export default function HomePage() {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="sr-only">Laga sepak bola hari ini</h1>
      <HomeView />
    </div>
  );
}
