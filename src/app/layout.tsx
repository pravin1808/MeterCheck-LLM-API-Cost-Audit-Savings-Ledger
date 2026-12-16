import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000",
  ),
  title: "MeterCheck — LLM API Cost Audit & Savings Ledger",
  description:
    "Audit your LLM API bill in 60 seconds. Compare model tiers, prompt caching, batch pricing, routing, and committed capacity without double-counting.",
  openGraph: {
    title: "MeterCheck — LLM API Cost Audit & Savings Ledger",
    description:
      "Cut your LLM API bill with verifiable math across six providers, prompt caching, 24h batching, and routing.",
    images: [{ url: "/api/og", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "MeterCheck — LLM API Cost Audit & Savings Ledger",
    description:
      "Audit your LLM API bill in 60 seconds with verifiable deterministic math.",
    images: ["/api/og"],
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
      className={`${geistSans.variable} ${geistMono.variable}`}
    >
      <body className="min-h-screen bg-[#F8FAFC] text-[#0F172A] antialiased">
        {children}
      </body>
    </html>
  );
}
