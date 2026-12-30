import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Fonts ship with the app (npm packages), so builds never need Google Fonts.
const geistSans = localFont({
  src: "../../node_modules/geist/dist/fonts/geist-sans/Geist-Variable.woff2",
  variable: "--font-geist-sans",
  weight: "100 900",
  display: "swap",
});
const geistMono = localFont({
  src: "../../node_modules/geist/dist/fonts/geist-mono/GeistMono-Variable.woff2",
  variable: "--font-geist-mono",
  weight: "100 900",
  display: "swap",
});
// Anek Latin (Ek Type): display face for titles and money. The latin-ext file
// carries the ₹ sign, so it is loaded as a fallback family right behind it.
const anek = localFont({
  src: "../../node_modules/@fontsource-variable/anek-latin/files/anek-latin-latin-standard-normal.woff2",
  variable: "--font-anek",
  weight: "100 800",
  display: "swap",
  declarations: [{ prop: "font-stretch", value: "75% 125%" }],
});
const anekExt = localFont({
  src: "../../node_modules/@fontsource-variable/anek-latin/files/anek-latin-latin-ext-standard-normal.woff2",
  variable: "--font-anek-ext",
  weight: "100 800",
  display: "swap",
  declarations: [{ prop: "font-stretch", value: "75% 125%" }],
});

export const metadata: Metadata = {
  title: { default: "OwnShop", template: "%s | OwnShop" },
  description: "Run your whole shop — billing, stock, udhaar, expenses and profit — in one place.",
  applicationName: "OwnShop",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "OwnShop", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f5f3" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0f0e" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${anek.variable} ${anekExt.variable} h-full antialiased`}
    >
      <body className="min-h-full">{children}</body>
    </html>
  );
}
