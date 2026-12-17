import { siteConfig } from "@/lib/config";
import { Fraunces, IBM_Plex_Mono, Inter } from "next/font/google";
import "./globals.css";

/** UI text everywhere (`font-sans`, `font-app`). */
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

/** Editorial serif for big headings on the public site (`font-display`). */
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

/** Codes, SKUs, order numbers and small labels (`font-mono`). */
const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

export const metadata = {
  metadataBase: new URL(siteConfig.url),
  applicationName: "Flip Baz",
  openGraph: { type: "website", siteName: "Flip Baz", locale: "en_PK" },
  twitter: { card: "summary_large_image" },
  title: {
    default: "Flip Baz | Sell products from around the world without stock",
    template: "%s | Flip Baz",
  },
  description:
    "List products from makers around the world on your own store. We check, pack and ship every order to your customer, in Pakistan or abroad.",
};

// Light by default; ThemeToggle switches this to the dark colour when chosen.
export const viewport = { themeColor: "#fbf6ec" };

/**
 * Runs before paint so a saved theme is applied without a flash. The site is
 * light unless the user picked dark with the toggle (the device setting is
 * ignored on purpose). Kept tiny and dependency-free.
 */
const themeScript = `(function(){try{var d=localStorage.getItem('fb-theme')==='dark';document.documentElement.classList.toggle('dark',d);if(d)addEventListener('DOMContentLoaded',function(){var m=document.querySelector('meta[name="theme-color"]');if(m)m.content='#0d1525';});}catch(e){}})();`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${inter.variable} ${fraunces.variable} ${plexMono.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-full flex-col font-sans">
        {/* Loading line, moved by lib/top-line.js. */}
        <div id="top-line" role="progressbar" aria-label="Loading" hidden suppressHydrationWarning />
        {children}
      </body>
    </html>
  );
}
