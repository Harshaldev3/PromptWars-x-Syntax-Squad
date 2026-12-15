import type { Metadata } from "next";
import { Fraunces, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import { EventKitProvider } from "@/context/EventKitContext";
import "./globals.css";

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "TrioPlan — Editorial Event Kit Studio",
  description:
    "Three editorial AI teammates — Aarav (Event Director), Maya (Lead Producer), and Vikram (Risk Hawk) — strategize, draft, audit, and verify your event kit.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${plusJakarta.variable} ${jetbrainsMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body
        className="min-h-full bg-[#EFE8DC] text-[#1E241E] text-[15px] leading-relaxed"
        suppressHydrationWarning
      >
        <EventKitProvider>
          <AppShell>{children}</AppShell>
        </EventKitProvider>
      </body>
    </html>
  );
}
