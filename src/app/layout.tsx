import type { Metadata } from "next";
import "./globals.css";
import { AppProvider } from "@/components/AppProvider";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "OctagonPick — Sistema de Predicciones UFC (MMA)",
  description:
    "Plataforma de pronósticos de UFC por puntos con Tale of the Tape, comodín Lock of the Night, ranking Pound-for-Pound y ligas privadas.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className="dark" suppressHydrationWarning>
      <body className="octagon-cage-bg min-h-screen antialiased">
        <AppProvider>
          <div className="flex min-h-screen flex-col">
            <Navbar />
            <main className="flex-1">{children}</main>
            <footer className="mt-16 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 py-6 text-center text-xs text-[var(--text-secondary)]">
              <div className="mx-auto max-w-7xl px-4">
                OctagonPick UFC Predictions • 100% Points Fantasy League (No
                Real-Money Betting) • Powered by Next.js, Neon PostgreSQL &
                Vercel
              </div>
            </footer>
          </div>
        </AppProvider>
      </body>
    </html>
  );
}
