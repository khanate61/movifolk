import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import Link from "next/link";
import "./globals.css";
import Navbar from "../components/Navbar";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Movifolk - Film ve Dizi Keşif Platformu",
    template: "%s | Movifolk",
  },
  description: "Filmleri keşfet, fragmanları izle ve yorumlarını paylaş.",
  icons: {
    icon: "/icon.webp",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="tr"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-zinc-950 text-white">
        <Script
          id="gtm-script"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
              new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
              j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
              'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
              })(window,document,'script','dataLayer','GTM-NMVXVFCZ');
            `,
          }}
        />
        <noscript>
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-NMVXVFCZ"
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
          />
        </noscript>
        <Navbar />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-zinc-800/80 bg-zinc-950/90 mt-16">
          <div className="max-w-7xl mx-auto px-6 py-6 flex flex-col gap-3 text-xs text-zinc-400">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <p>
                © 2026 Movifolk. Kullanıcı paylaşımlarından ilgili
                kullanıcılar sorumludur.
              </p>
              <nav className="flex items-center gap-5 flex-wrap">
                <Link
                  href="/terms"
                  className="hover:text-amber-400 transition-colors"
                >
                  Kullanım Koşulları
                </Link>
                <Link
                  href="/privacy"
                  className="hover:text-amber-400 transition-colors"
                >
                  Gizlilik ve KVKK
                </Link>
                <Link
                  href="/contact"
                  className="hover:text-amber-400 transition-colors"
                >
                  İletişim ve Bildirim
                </Link>
              </nav>
            </div>
            <p className="text-[11px] text-zinc-500 text-center sm:text-left">
              Bu ürün TMDB API&apos;sini kullanmaktadır ancak TMDB tarafından
              onaylanmamış veya sertifikalandırılmamıştır.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}