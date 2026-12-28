import type { Metadata } from "next";
import "./globals.css";
import Navbar from "@/components/layout/Navbar";
import AudioPlayer from "@/components/layout/AudioPlayer";
import SessionProvider from "@/components/providers/SessionProvider";
import Footer from "@/components/layout/Footer";
import FooterSwitch from "@/components/layout/FooterSwitch";
import StudioFooter from "@/components/layout/StudioFooter";
import SignInDialog from "@/components/auth/SignInDialog";
import { BRAND_SUFFIX, composeTitle, pageMetadata, SITE_NAME, siteUrl } from "@/lib/seo";
import { STATIC_PAGES } from "@/lib/seo-pages";

// Site-wide defaults. Public pages set their own title (absolute, brand once), description, canonical and preview via
// pageMetadata() in src/lib/seo.ts. The template only applies to plain titles such as "Admin" → "Admin | Soundfuel".
const defaults = pageMetadata(STATIC_PAGES.home);

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  applicationName: SITE_NAME,
  title: { default: composeTitle(STATIC_PAGES.home.title), template: `%s${BRAND_SUFFIX}` },
  description: defaults.description,
  // No og:url or canonical here: pages that do not set their own must not claim the homepage's URL.
  openGraph: { ...defaults.openGraph, url: undefined },
  twitter: defaults.twitter,
  formatDetection: { telephone: false, email: false, address: false },
  icons: {
    // Pixel-grid tangerine mark: bars sit on whole pixels at 16 and 32 px, so tabs show clean edges.
    icon: [
      { url: "/icons/soundfuel-favicon.svg", type: "image/svg+xml" },
      { url: "/icons/soundfuel-32.png", type: "image/png", sizes: "32x32" },
      { url: "/icons/soundfuel-16.png", type: "image/png", sizes: "16x16" },
    ],
    shortcut: "/favicon.ico",
    apple: [{ url: "/icons/soundfuel-apple-touch.png", sizes: "180x180", type: "image/png" }],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en-IN">
      <head><link rel="preload" href="/fonts/Sora-Variable.woff2" as="font" type="font/woff2" crossOrigin="anonymous" /></head>
      <body className="flex min-h-screen flex-col bg-canvas">
        <SessionProvider>
          <Navbar />
          <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-accent-500 focus:px-5 focus:py-3 focus:font-bold focus:text-on-accent">Skip to content</a>
          <main id="main-content" tabIndex={-1} className="flex-1 pb-16 outline-none">{children}</main>
          <FooterSwitch studio={<StudioFooter />}><Footer /></FooterSwitch>
          <AudioPlayer />
          <SignInDialog />
        </SessionProvider>
      </body>
    </html>
  );
}
