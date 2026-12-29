import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";
import { OfflineBanner } from "@/components/ui/offline-banner";
import { AuthenticatedShell } from "@/components/layout/authenticated-shell";

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-manrope",
  display: "swap",
});

const siteUrl = (() => {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw) {
    try {
      return new URL(raw);
    } catch {
      // Fallback to default URL when NEXT_PUBLIC_SITE_URL is invalid
    }
  }
  return new URL("https://suppsync.vercel.app");
})();

const defaultTitle = "SuppSync — Supplement & Protocol Tracker";
const defaultDescription =
  "Track daily supplements, dosing schedules, 28-day adherence consistency, and lab markers in one place.";

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: {
    default: defaultTitle,
    template: "%s | SuppSync",
  },
  description: defaultDescription,
  icons: {
    icon: "/assets/suppsync-app-icon.png",
    shortcut: "/assets/suppsync-app-icon.png",
    apple: "/assets/suppsync-app-icon.png",
  },
  manifest: "/manifest.webmanifest",
  openGraph: {
    type: "website",
    siteName: "SuppSync",
    title: defaultTitle,
    description: defaultDescription,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: defaultTitle,
    description: defaultDescription,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={manrope.variable}>
      <body className="font-sans antialiased bg-background text-foreground relative min-h-screen overflow-x-hidden">
        <OfflineBanner />
        <AuthenticatedShell>
          {children}
        </AuthenticatedShell>
      </body>
    </html>
  );
}
