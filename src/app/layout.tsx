import type { Metadata } from "next";
import "./globals.css";
import Navbar from "@/components/layout/Navbar";
import AudioPlayer from "@/components/layout/AudioPlayer";
import SessionProvider from "@/components/providers/SessionProvider";
import Footer from "@/components/layout/Footer";
import SignInDialog from "@/components/auth/SignInDialog";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || "http://localhost:3000"),
  title: { default: "Soundfuel", template: "%s · Soundfuel" },
  description: "Discover original Indian beats, instruments and sound packs from independent producers. Explore the Soundfuel catalog preview.",
  openGraph: { title: "Soundfuel", description: "Indian roots. Original beats and sounds.", type: "website" },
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
    <html lang="en">
      <head><link rel="preload" href="/fonts/Sora-Variable.woff2" as="font" type="font/woff2" crossOrigin="anonymous" /></head>
      <body className="flex min-h-screen flex-col bg-canvas">
        <SessionProvider>
          <Navbar />
          <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-accent-500 focus:px-5 focus:py-3 focus:font-bold focus:text-on-accent">Skip to content</a>
          <main id="main-content" tabIndex={-1} className="flex-1 pb-16 outline-none">{children}</main>
          <Footer />
          <AudioPlayer />
          <SignInDialog />
        </SessionProvider>
      </body>
    </html>
  );
}
