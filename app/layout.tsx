import "./globals.css";

import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Inter } from "next/font/google";

import { SITE_DESCRIPTION, SITE_NAME, THEME_COLOR } from "@/lib/site";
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
  title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  // iOS: buka layar penuh dari layar utama, dengan bilah status gelap di atas halaman.
  appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: "black" },
};

export const viewport: Viewport = {
  themeColor: THEME_COLOR,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // theme.js bisa menambah data-theme sebelum hydrate; React harus membiarkannya.
    <html
      lang="id"
      className={`${inter.variable} ${barlowCondensed.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Harus memblokir: tema dipasang sebelum halaman digambar. File terpisah karena
            dangerouslySetInnerHTML dilarang (security-policies.md §5). */}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/theme.js" />
        {/* Tanpa async: dengan async ia antre di belakang JavaScript aplikasi. */}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/early-data.js" />
      </head>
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
