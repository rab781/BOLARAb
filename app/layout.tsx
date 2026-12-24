import "./globals.css";

import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Inter } from "next/font/google";

import { BottomNav } from "@/components/layout/BottomNav";
import { Header } from "@/components/layout/Header";

import { Providers } from "./providers";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

// Angka skor, menit, dan jam kick-off bergaya papan skor stadion (design.md §7).
const barlowCondensed = Barlow_Condensed({
  variable: "--font-barlow-condensed",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: { default: "BOLARAb", template: "%s · BOLARAb" },
  description: "Nonton streaming sepak bola: laga live, jadwal, dan hasil.",
};

export const viewport: Viewport = {
  themeColor: "#0b0f14",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${inter.variable} ${barlowCondensed.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <Providers>
          <Header />
          {/* Lebar isi diatur tiap halaman; halaman tonton butuh lebih lebar dari yang lain. */}
          <main className="w-full flex-1 px-4 pt-6 pb-24 sm:pb-12">{children}</main>
          <BottomNav />
        </Providers>
      </body>
    </html>
  );
}
