import type { Metadata } from "next";
import { JetBrains_Mono, Outfit, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { OfflineBanner } from "@/components/ui/offline-banner";
import { AuthenticatedShell } from "@/components/layout/authenticated-shell";
import { ColdLaunchSplash } from "@/components/layout/cold-launch-splash";
import { ThemeProvider } from "@/components/haven/theme-context";
import { THEME_INIT_SCRIPT } from "@/lib/theme";

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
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
    icon: [
      { url: "/assets/suppsync-favicon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/assets/suppsync-app-icon.png", sizes: "2000x2000", type: "image/png" },
    ],
    shortcut: "/assets/suppsync-favicon-192.png",
    apple: "/assets/suppsync-apple-icon-180.png",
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
    <html
      lang="en"
      className={`${outfit.variable} ${plusJakartaSans.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script>{THEME_INIT_SCRIPT}</script>
      </head>
      <body className="font-sans antialiased bg-background text-foreground relative min-h-screen overflow-x-hidden">
        <ThemeProvider>
          <ColdLaunchSplash />
          <OfflineBanner />
          <AuthenticatedShell>{children}</AuthenticatedShell>
        </ThemeProvider>
      </body>
    </html>
  );
}
