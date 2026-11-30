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
  title: {
    default: "Flip Baz | Sell products from around the world without stock",
    template: "%s | Flip Baz",
  },
  description:
    "List products from makers around the world on your own store. We check, pack and ship every order to your customer, in Pakistan or abroad.",
};

export const viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f3ee" },
    { media: "(prefers-color-scheme: dark)", color: "#141311" },
  ],
};

/**
 * Runs before paint so the saved (or system) theme is applied without a flash.
 * Kept tiny and dependency-free on purpose.
 */
const themeScript = `(function(){try{var t=localStorage.getItem('fb-theme');var d=t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.classList.toggle('dark',d);}catch(e){}})();`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${inter.variable} ${fraunces.variable} ${plexMono.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
