import { siteConfig } from "@/lib/config";
import localFont from "next/font/local";
import "./globals.css";

/*
 * Fonts live in app/fonts, not on Google's servers: a build must not fail because
 * another website is slow (see app/fonts/README.md).
 */

/** UI text everywhere (`font-sans`, `font-app`). */
const inter = localFont({
  src: "./fonts/inter-latin.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
  declarations: [
    {
      prop: "unicode-range",
      value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
    },
  ],
});

/** Inter for accented letters outside basic Latin (ş, ł, ₨…): only downloaded when a page uses one. */
const interExt = localFont({
  src: "./fonts/inter-latin-ext.woff2",
  variable: "--font-inter-ext",
  weight: "100 900",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF",
    },
  ],
});

/** Editorial serif for big headings on the public site (`font-display`). */
const fraunces = localFont({
  src: "./fonts/fraunces-latin.woff2",
  variable: "--font-fraunces",
  weight: "400 500",
  display: "swap",
  adjustFontFallback: "Times New Roman",
});

/** Codes, SKUs, order numbers and small labels (`font-mono`). */
const plexMono = localFont({
  src: [
    { path: "./fonts/plex-mono-latin-400.woff2", weight: "400" },
    { path: "./fonts/plex-mono-latin-500.woff2", weight: "500" },
  ],
  variable: "--font-plex-mono",
  display: "swap",
  adjustFontFallback: false,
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
    <html lang="en" className={`${inter.variable} ${interExt.variable} ${fraunces.variable} ${plexMono.variable} h-full antialiased`} suppressHydrationWarning>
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
