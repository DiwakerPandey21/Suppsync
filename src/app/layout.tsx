import type { Metadata } from "next";
import "./globals.css";
import { OfflineBanner } from "@/components/ui/offline-banner";
import { AuthenticatedShell } from "@/components/layout/authenticated-shell";

export const metadata: Metadata = {
  title: "SuppSync — Supplement & Protocol Tracker",
  description: "Track daily supplements, dosing schedules, biomarkers, and training goals in one place.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased bg-background text-foreground relative min-h-screen overflow-x-hidden">
        <OfflineBanner />
        <AuthenticatedShell>
          {children}
        </AuthenticatedShell>
      </body>
    </html>
  );
}
